#!/usr/bin/env bash
# One private four-seat Dead Air room. No default route, masquerade or global forwarding.
set -euo pipefail
umask 077
export PATH=/usr/sbin:/usr/bin:/sbin:/bin
fail() { echo "安装中止，$*" >&2; exit 1; }
[[ $EUID == 0 ]] || fail '请用 sudo bash 或在 root 终端运行。'
[[ $# == 1 ]] || fail '需要一个参数，填写服务器公网 IPv4。'
server=$1
[[ $server =~ ^[0-9]{1,3}(\.[0-9]{1,3}){3}$ ]] || fail '地址格式不对，请只填 IPv4，不带端口。'
IFS=. read -ra octets <<<"$server"
for n in "${octets[@]}"; do
    [[ $n == 0 || $n != 0* ]] && (( 10#$n <= 255 )) || fail '无效的 IPv4 地址。'
done
[[ -e /etc/debian_version && -d /run/systemd/system ]] || fail '需要采用 systemd 的 Debian 或 Ubuntu。'
exec 9>/run/lock/deadair-wireguard.lock
flock -n 9 || fail '安装正在进行，请勿重复启动。'
base=/etc/wireguard
conf=$base/da-game.conf
rules=$base/da-game-firewall
profiles=/var/lib/deadair-wireguard
unit=wg-quick@da-game.service
marker='# Dead Air WireGuard v1'
files=(DA-Host DA-2 DA-3 DA-4)
status() {
    systemctl is-active --quiet "$unit" && [[ $(wg show da-game listen-port) == 51820 ]] &&
        [[ $(wg show da-game peers |wc -l) == 4 ]] || fail "服务未就绪，请查看 systemctl status $unit。"
    echo "WireGuard 已启动，监听 UDP 51820。请在腾讯云防火墙放行该端口。"
    echo "配置目录 $profiles"
    echo '房主用 DA-Host.conf，三位队友分别用 DA-2.conf、DA-3.conf、DA-4.conf。'
    echo '每个人只拿自己的文件，里面有私钥。导入并激活后，队友在游戏里填 10.79.0.2。'
}
if [[ -e $conf || -L $conf ]]; then
    [[ -f $conf && ! -L $conf && -x $rules && -d $profiles ]] &&
        grep -qxF "$marker $server" "$conf" || fail '已有配置或地址变化，未覆盖任何文件。'
    for name in "${files[@]}"; do
        [[ -s $profiles/$name.conf && ! -L $profiles/$name.conf ]] || fail '配置有缺失，请先检查原文件。'
    done
    systemctl enable --now "$unit"
    status
    exit
fi
for path in "$profiles" "$rules"; do
    [[ ! -e $path && ! -L $path ]] || fail "$path 已存在，未覆盖原文件。"
done
owner=${SUDO_USER:-root}
uid=$(id -u "$owner")
gid=$(id -g "$owner")
if ! command -v wg-quick >/dev/null || ! command -v iptables >/dev/null ||
   ! command -v ss >/dev/null || ! command -v python3 >/dev/null; then
    apt-get -o Acquire::Retries=3 update
    DEBIAN_FRONTEND=noninteractive apt-get -o Acquire::Retries=3 install -y --no-remove --no-install-recommends \
        wireguard-tools iproute2 iptables python3
fi
! ip link show da-game >/dev/null 2>&1 || fail '已存在同名网络接口。'
[[ -z $(ss -H -lun 'sport = :51820') ]] || fail 'UDP 51820 已占用。'
! systemctl is-enabled --quiet "$unit" 2>/dev/null || fail '检测到已有同名服务。'
iptables -w 5 -S INPUT >/dev/null
python3 - "$server" <<'PY'
import ipaddress, json, subprocess, sys
network = ipaddress.ip_network("10.79.0.0/24")
if not ipaddress.ip_address(sys.argv[1]).is_global:
    sys.exit("请填写服务器的公网 IPv4。")
routes = json.loads(subprocess.check_output(["ip", "-j", "-4", "route", "show", "table", "all"]))
for route in routes:
    dst = route.get("dst", "default")
    if dst != "default" and network.overlaps(ipaddress.ip_network(dst, strict=False)):
        sys.exit("10.79.0.0/24 和服务器已有路由冲突，已停止。")
PY
if [[ ! -d $base ]]; then install -d -m 700 "$base"; fi
tmp=$(mktemp -d "$base/.da-XXXXXXXX")
created=0
rollback() {
    local rc=$?
    if (( rc && created )); then
        systemctl disable --now "$unit" >/dev/null 2>&1 || true
        [[ ! -x $rules ]] || "$rules" down || true
        rm -f -- "$conf" "$rules"
        for name in "${files[@]}"; do rm -f -- "$profiles/$name.conf"; done
        rmdir "$profiles" 2>/dev/null || true
    fi
    rm -rf -- "$tmp"
}
trap rollback EXIT
trap 'exit 1' INT TERM
cat >"$tmp/rules" <<'RULES'
#!/bin/bash
set -euo pipefail
rule() {
    local chain=$1
    shift
    local args=("$@" -m comment --comment deadair-wg-v1)
    if iptables -w 5 -C "$chain" "${args[@]}" 2>/dev/null; then
        if [[ $mode == down ]]; then iptables -w 5 -D "$chain" "${args[@]}"; fi
    elif [[ $mode == up ]]; then
        iptables -w 5 -I "$chain" 1 "${args[@]}"
    fi
}
mode=$1
[[ $mode == up || $mode == down ]] || exit 2
if [[ $mode == up ]]; then
    trap '"$0" down' ERR
    sysctl -qw net.ipv4.conf.da-game.forwarding=0
fi
# -I puts the last two exceptions above the interface-specific drops.
rule INPUT -i da-game -j DROP
rule INPUT ! -i da-game -p udp --dport 51820 -j ACCEPT
rule FORWARD -i da-game -j DROP
rule FORWARD -o da-game -j DROP
rule FORWARD -i da-game -o da-game -s 10.79.0.0/24 -d 10.79.0.2 -p udp --dport 7777 -j ACCEPT
rule FORWARD -i da-game -o da-game -s 10.79.0.2 -d 10.79.0.0/24 -p udp --sport 7777 -m conntrack --ctstate ESTABLISHED -j ACCEPT
if [[ $mode == up ]]; then sysctl -qw net.ipv4.conf.da-game.forwarding=1; fi
RULES
wg genkey >"$tmp/server"
pub=$(wg pubkey <"$tmp/server")
cat >"$tmp/da-game.conf" <<EOF
$marker $server
[Interface]
Address = 10.79.0.1/24
PrivateKey = $(cat "$tmp/server")
ListenPort = 51820
MTU = 1380
PostUp = $rules up
PostDown = $rules down
EOF
for i in 0 1 2 3; do
    addr=10.79.0.$((i+2))
    allowed=10.79.0.2/32
    if (( i == 0 )); then allowed='10.79.0.3/32, 10.79.0.4/32, 10.79.0.5/32'; fi
    wg genkey >"$tmp/key"
    cat >>"$tmp/da-game.conf" <<EOF

[Peer]
PublicKey = $(wg pubkey <"$tmp/key")
AllowedIPs = $addr/32
EOF
    cat >"$tmp/${files[i]}.conf" <<EOF
[Interface]
Address = $addr/32
PrivateKey = $(cat "$tmp/key")
MTU = 1380

[Peer]
PublicKey = $pub
Endpoint = $server:51820
AllowedIPs = $allowed
PersistentKeepalive = 20
EOF
done
mkdir -m 750 "$profiles"
created=1
chgrp "$gid" "$profiles"
for name in "${files[@]}"; do
    install -o "$uid" -g "$gid" -m 600 "$tmp/$name.conf" "$profiles/$name.conf"
done
install -m 700 "$tmp/rules" "$rules"
install -m 600 "$tmp/da-game.conf" "$conf"
systemctl enable --now "$unit"
status
