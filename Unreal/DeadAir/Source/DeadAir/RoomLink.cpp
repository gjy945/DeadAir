#include "RoomLink.h"

// Unreal's Windows adapter list omits virtual tunnels. Only examine local
// interface metadata. No sockets are opened and no profile files are read.
#if defined(_WIN32)
#include <vector>
#if defined(WITH_ENGINE)
#include "Windows/AllowWindowsPlatformTypes.h"
THIRD_PARTY_INCLUDES_START
#endif
#include <winsock2.h>
#include <iphlpapi.h>
#if defined(WITH_ENGINE)
THIRD_PARTY_INCLUDES_END
#include "Windows/HideWindowsPlatformTypes.h"
#endif
#elif defined(__linux__)
#include <ifaddrs.h>
#include <net/if.h>
#include <netinet/in.h>
#endif

int DARoomLink::Active() {
    int Result=None;
#if defined(_WIN32)
    unsigned long Size=15360;
    std::vector<unsigned char> Bytes;
    for(int Attempt=0;Attempt<3;++Attempt) {
        Bytes.resize(Size);
        auto* All=reinterpret_cast<IP_ADAPTER_ADDRESSES*>(Bytes.data());
        const auto Status=GetAdaptersAddresses(AF_INET,
            GAA_FLAG_SKIP_ANYCAST|GAA_FLAG_SKIP_MULTICAST|GAA_FLAG_SKIP_DNS_SERVER,nullptr,All,&Size);
        if(Status==ERROR_BUFFER_OVERFLOW)continue;
        if(Status!=NO_ERROR)return None;
        for(auto* Adapter=All;Adapter;Adapter=Adapter->Next) {
            if(Adapter->OperStatus!=IfOperStatusUp || !Adapter->FriendlyName)continue;
            for(auto* Entry=Adapter->FirstUnicastAddress;Entry;Entry=Entry->Next) {
                const auto* Address=Entry->Address.lpSockaddr;
                if(!Address || Address->sa_family!=AF_INET || Entry->DadState!=IpDadStatePreferred)continue;
                const auto& Ip=reinterpret_cast<const sockaddr_in*>(Address)->sin_addr;
                Result=Combine(Result,Match(Adapter->FriendlyName,reinterpret_cast<const unsigned char*>(&Ip)));
            }
        }
        break;
    }
#elif defined(__linux__)
    ifaddrs* All=nullptr;
    if(getifaddrs(&All)!=0)return None;
    for(auto* Entry=All;Entry;Entry=Entry->ifa_next) {
        if(!(Entry->ifa_flags & IFF_UP) || !Entry->ifa_addr || Entry->ifa_addr->sa_family!=AF_INET)continue;
        const auto& Ip=reinterpret_cast<const sockaddr_in*>(Entry->ifa_addr)->sin_addr;
        Result=Combine(Result,Match(Entry->ifa_name,reinterpret_cast<const unsigned char*>(&Ip)));
    }
    freeifaddrs(All);
#endif
    return Result;
}
