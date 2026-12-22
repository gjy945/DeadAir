// Runs on the .NET Framework shipped with Windows 10/11. All offsets are 64-bit.
// The compiler embeds the exact file list and the uncompressed SHA-256 digests
// inside the PE resources. Only the compressed bytes follow the executable.
using System;
using System.IO;
using System.IO.Compression;
using System.Reflection;
using System.Security.Cryptography;
using System.Diagnostics;
using System.Threading;
using System.Runtime.InteropServices;

[assembly: AssemblyTitle("失频 · Dead Air")]
[assembly: AssemblyProduct("Dead Air")]
[assembly: AssemblyCompany("Dead Air")]

internal static class Launcher {
    [DllImport("user32.dll", CharSet = CharSet.Unicode)]
    static extern int MessageBox(IntPtr owner, string text, string title, uint style);

    static void Unpack(string directory, StreamReader manifest, long length) {
        string prefix = Path.GetFullPath(directory) + Path.DirectorySeparatorChar;
        byte[] buffer = new byte[128 * 1024];
        using (FileStream file = File.OpenRead(Assembly.GetExecutingAssembly().Location)) {
            file.Seek(-length, SeekOrigin.End);
            using (var data = new GZipStream(file, CompressionMode.Decompress)) {
                string entry;
                while ((entry = manifest.ReadLine()) != null) {
                    var parts = entry.Split('\t');
                    var path = Path.GetFullPath(Path.Combine(prefix, parts[2]));
                    if (!path.StartsWith(prefix, StringComparison.OrdinalIgnoreCase))
                        throw new InvalidDataException(parts[2]);
                    Directory.CreateDirectory(Path.GetDirectoryName(path));
                    long remaining = Int64.Parse(parts[0]);
                    using (var hash = SHA256.Create())
                    using (var target = new FileStream(path, FileMode.CreateNew, FileAccess.Write, FileShare.None)) {
                        while (remaining > 0) {
                            int count = data.Read(buffer, 0, (int)Math.Min(remaining, buffer.Length));
                            if (count == 0) throw new EndOfStreamException(parts[2]);
                            target.Write(buffer, 0, count);
                            hash.TransformBlock(buffer, 0, count, buffer, 0);
                            remaining -= count;
                        }
                        hash.TransformFinalBlock(buffer, 0, 0);
                        if (BitConverter.ToString(hash.Hash).Replace("-", "") != parts[1])
                            throw new InvalidDataException("校验失败 " + parts[2]);
                    }
                }
                if (data.ReadByte() != -1) throw new InvalidDataException("包内存在多余数据");
            }
        }
    }

    static int Main(string[] args) {
        bool test = args.Length == 2 && args[0] == "--extract";
        try {
            using (var files = new StreamReader(Assembly.GetExecutingAssembly().GetManifestResourceStream("layout"))) {
                string build = files.ReadLine();
                long size = Int64.Parse(files.ReadLine());
                var root = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "DeadAir");
                string folder = test ? Path.GetFullPath(args[1]) : Path.Combine(root, build);
                string exe = Path.Combine(folder, "DeadAir.exe");
                using (var gate = new Mutex(false, "DeadAir-" + build)) {
                    try { gate.WaitOne(); } catch (AbandonedMutexException) {}
                    try {
                        if (test && Directory.Exists(folder)) throw new IOException("目标目录已存在");
                        if (test || !File.Exists(exe) || !File.Exists(Path.Combine(folder, "ready"))) {
                            string temp = folder + ".tmp-" + Guid.NewGuid().ToString("N");
                            Directory.CreateDirectory(temp);
                            try {
                                Unpack(temp, files, size);
                                if (!test) File.WriteAllText(Path.Combine(temp, "ready"), build);
                                if (!test && Directory.Exists(folder))
                                    Directory.Move(folder, folder + ".old-" + Guid.NewGuid().ToString("N"));
                                Directory.Move(temp, folder);
                            } finally {
                                if (Directory.Exists(temp)) Directory.Delete(temp, true);
                            }
                        }
                    } finally { gate.ReleaseMutex(); }
                }
                if (!test) Process.Start(new ProcessStartInfo(exe) { WorkingDirectory = folder, UseShellExecute = false });
                return 0;
            }
        } catch (Exception e) {
            if (test || Environment.OSVersion.Platform != PlatformID.Win32NT)
                Console.Error.WriteLine(e.ToString());
            else MessageBox(IntPtr.Zero, "失频启动失败，请检查安装包和系统盘空间。\n" + e.Message, "Dead Air", 16);
            return 1;
        }
    }
}
