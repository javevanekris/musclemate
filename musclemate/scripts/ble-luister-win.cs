// Luisterprogramma voor een Bluetooth-weegschaal op een Windows-pc, zonder browser en zonder extra software.
// Bouwen en starten: zie ble-luister-win.ps1. Geschreven voor de C#-compiler die bij Windows zit (C# 5).
//
// Het programma zoekt naar advertenties, verbindt met het eerste apparaat dat de Fitdays-dienst FFB0 adverteert (of met
// --adres), leest de kenmerken uit en luistert naar meldingen. Het schrijft alleen de aanmelding voor meldingen, net als
// de app; verder gaat er niets naar het apparaat. Elke regel gaat naar het scherm en naar het logbestand.
using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Text.RegularExpressions;
using System.Threading;
using Windows.Devices.Bluetooth;
using Windows.Devices.Bluetooth.Advertisement;
using Windows.Devices.Bluetooth.GenericAttributeProfile;
using Windows.Foundation;
using Windows.Storage.Streams;

static class BleLuister
{
    class Seen
    {
        public string Name = "";
        public HashSet<string> Services = new HashSet<string>();
        public string Last = "";
        public int Lines;
    }

    static readonly object Gate = new object();
    static StreamWriter logFile;
    static readonly Dictionary<ulong, Seen> seen = new Dictionary<ulong, Seen>();
    static readonly List<object> keepAlive = new List<object>();
    static readonly ManualResetEvent found = new ManualResetEvent(false);
    static readonly ManualResetEvent dropped = new ManualResetEvent(false);
    static readonly Regex scaleName = new Regex("scale|jeeti|lefu|icomon|chipsea|swan|evolve|fitdays|sacoma|weeg|body|fat", RegexOptions.IgnoreCase);
    static ulong target;
    static string wantedName = "";
    static int notifications;

    static void Log(string line)
    {
        string stamped = DateTime.Now.ToString("HH:mm:ss.fff") + "  " + line;
        lock (Gate)
        {
            Console.WriteLine(stamped);
            if (logFile != null) { logFile.WriteLine(stamped); logFile.Flush(); }
        }
    }

    static string Hex(IBuffer b)
    {
        if (b == null || b.Length == 0) return "";
        // Zonder de hulpmethoden van .NET: die verwijzen naar een Windows.winmd uit de SDK, en die staat niet op elke pc.
        byte[] bytes = new byte[b.Length];
        DataReader.FromBuffer(b).ReadBytes(bytes);
        return BitConverter.ToString(bytes).Replace("-", " ").ToLowerInvariant();
    }

    static string Short(Guid g)
    {
        string s = g.ToString();
        return s.StartsWith("0000") && s.EndsWith("-0000-1000-8000-00805f9b34fb") ? s.Substring(4, 4) : s;
    }

    static T Wait<T>(IAsyncOperation<T> op, int ms, string what)
    {
        DateTime end = DateTime.UtcNow.AddMilliseconds(ms);
        while (op.Status == AsyncStatus.Started)
        {
            if (DateTime.UtcNow > end) { Log("# geen antwoord binnen " + ms + " ms: " + what); return default(T); }
            Thread.Sleep(15);
        }
        if (op.Status != AsyncStatus.Completed) throw new InvalidOperationException(what + ": " + op.Status + " " + (op.ErrorCode == null ? "" : op.ErrorCode.Message));
        return op.GetResults();
    }

    static void OnAdvert(BluetoothLEAdvertisementWatcher w, BluetoothLEAdvertisementReceivedEventArgs a)
    {
        try
        {
            BluetoothLEAdvertisement adv = a.Advertisement;
            Seen s;
            bool log;
            string line;
            lock (seen)
            {
                if (!seen.TryGetValue(a.BluetoothAddress, out s)) { s = new Seen(); seen[a.BluetoothAddress] = s; }
                if (!string.IsNullOrEmpty(adv.LocalName)) s.Name = adv.LocalName;
                foreach (Guid g in adv.ServiceUuids) s.Services.Add(Short(g));
                string man = string.Join(" | ", adv.ManufacturerData.Select(m => m.CompanyId.ToString("x4") + ":" + Hex(m.Data)));
                string svcData = string.Join(" | ", adv.DataSections.Where(d => d.DataType == 0x16 || d.DataType == 0x20 || d.DataType == 0x21).Select(d => d.DataType.ToString("x2") + ":" + Hex(d.Data)));
                line = string.Format("adv {0:x12} naam '{1}' diensten [{2}] fabrikant [{3}] dienstdata [{4}]", a.BluetoothAddress, s.Name, string.Join(",", s.Services), man, svcData);
                bool interesting = s.Services.Contains("ffb0") || scaleName.IsMatch(s.Name);
                log = s.Last != line && (interesting || s.Lines < 3);
                s.Last = line;
                if (log) s.Lines++;
                if (target == 0 && interesting && (wantedName.Length == 0 || s.Name.IndexOf(wantedName, StringComparison.OrdinalIgnoreCase) >= 0))
                {
                    target = a.BluetoothAddress;
                    found.Set();
                }
            }
            if (log) Log(line + " rssi " + a.RawSignalStrengthInDBm);
        }
        catch (Exception e) { Log("# fout in advertentie: " + e.Message); }
    }

    static void OnValue(GattCharacteristic c, GattValueChangedEventArgs e)
    {
        Interlocked.Increment(ref notifications);
        Log("melding " + Short(c.Uuid) + ": " + Hex(e.CharacteristicValue));
    }

    static bool Connect(ulong addr)
    {
        Log("# verbinden met " + addr.ToString("x12"));
        BluetoothLEDevice dev = Wait(BluetoothLEDevice.FromBluetoothAddressAsync(addr), 15000, "apparaat openen");
        if (dev == null) { Log("# apparaat niet bereikbaar"); return false; }
        keepAlive.Add(dev);
        Log("# apparaat '" + dev.Name + "', status " + dev.ConnectionStatus);
        dev.ConnectionStatusChanged += (d, o) =>
        {
            Log("# verbindingsstatus: " + d.ConnectionStatus);
            if (d.ConnectionStatus == BluetoothConnectionStatus.Disconnected) dropped.Set();
        };
        GattDeviceServicesResult sr = Wait(dev.GetGattServicesAsync(BluetoothCacheMode.Uncached), 20000, "diensten ophalen");
        if (sr == null) return false;
        Log("# diensten: " + sr.Status + ", " + sr.Services.Count + " stuks");
        if (sr.Status != GattCommunicationStatus.Success) return false;

        var listen = new List<GattCharacteristic>();
        foreach (GattDeviceService svc in sr.Services)
        {
            keepAlive.Add(svc);
            Log("dienst " + Short(svc.Uuid));
            GattCharacteristicsResult cr = null;
            try { cr = Wait(svc.GetCharacteristicsAsync(BluetoothCacheMode.Uncached), 10000, "kenmerken van " + Short(svc.Uuid)); }
            catch (Exception e) { Log("  kenmerken niet leesbaar: " + e.GetBaseException().Message); }
            if (cr == null) continue;
            if (cr.Status != GattCommunicationStatus.Success) { Log("  kenmerken niet leesbaar: " + cr.Status); continue; }
            foreach (GattCharacteristic c in cr.Characteristics)
            {
                keepAlive.Add(c);
                GattCharacteristicProperties p = c.CharacteristicProperties;
                Log("  kenmerk " + Short(c.Uuid) + "  [" + p + "]");
                if ((p & GattCharacteristicProperties.Read) != 0)
                {
                    try
                    {
                        GattReadResult rr = Wait(c.ReadValueAsync(BluetoothCacheMode.Uncached), 5000, "lezen van " + Short(c.Uuid));
                        if (rr != null && rr.Status == GattCommunicationStatus.Success) Log("    gelezen " + Short(c.Uuid) + ": " + Hex(rr.Value));
                        else if (rr != null) Log("    lezen mislukt: " + rr.Status);
                    }
                    catch (Exception e) { Log("    lezen mislukt: " + e.GetBaseException().Message); }
                }
                if ((p & (GattCharacteristicProperties.Notify | GattCharacteristicProperties.Indicate)) != 0) listen.Add(c);
            }
        }

        // De bron voor Lefu meldt zich eerst aan op FFB3 en dan op FFB2; hier dezelfde volgorde.
        foreach (GattCharacteristic c in listen.OrderBy(c => Short(c.Uuid) == "ffb3" ? 0 : 1))
        {
            bool indicate = (c.CharacteristicProperties & GattCharacteristicProperties.Indicate) != 0;
            try
            {
                c.ValueChanged += OnValue;
                GattCommunicationStatus st = Wait(c.WriteClientCharacteristicConfigurationDescriptorAsync(
                    indicate ? GattClientCharacteristicConfigurationDescriptorValue.Indicate : GattClientCharacteristicConfigurationDescriptorValue.Notify),
                    8000, "aanmelden op " + Short(c.Uuid));
                Log("    luistert naar " + Short(c.Uuid) + (indicate ? " (indicate)" : " (notify)") + ": " + st);
            }
            catch (Exception e) { Log("    luisteren mislukt op " + Short(c.Uuid) + ": " + e.GetBaseException().Message); }
        }
        return true;
    }

    static int Main(string[] args)
    {
        int scanSeconds = 120, listenSeconds = 120;
        bool scanOnly = false;
        string logPath = null;
        for (int i = 0; i < args.Length; i++)
        {
            string a = args[i];
            if (a == "--zoeken" && i + 1 < args.Length) scanSeconds = int.Parse(args[++i]);
            else if (a == "--luisteren" && i + 1 < args.Length) listenSeconds = int.Parse(args[++i]);
            else if (a == "--adres" && i + 1 < args.Length) target = Convert.ToUInt64(args[++i].Replace(":", ""), 16);
            else if (a == "--naam" && i + 1 < args.Length) wantedName = args[++i];
            else if (a == "--log" && i + 1 < args.Length) logPath = args[++i];
            else if (a == "--alleen-zoeken") scanOnly = true;
        }
        if (logPath != null) logFile = new StreamWriter(logPath, true);
        if (target != 0) found.Set();

        var watcher = new BluetoothLEAdvertisementWatcher();
        watcher.ScanningMode = BluetoothLEScanningMode.Active;
        watcher.Received += OnAdvert;
        watcher.Stopped += (w, e) => Log("# zoeken gestopt: " + e.Error);
        watcher.Start();
        Log("# zoeken gestart, maximaal " + scanSeconds + " s");

        if (scanOnly)
        {
            Thread.Sleep(scanSeconds * 1000);
            watcher.Stop();
            Log("# klaar: " + seen.Count + " apparaten gezien");
            return 0;
        }
        if (!found.WaitOne(scanSeconds * 1000))
        {
            watcher.Stop();
            Log("# geen weegschaal gevonden; " + seen.Count + " andere apparaten gezien");
            return 2;
        }
        bool ok;
        try { ok = Connect(target); }
        catch (Exception e) { Log("# verbinden mislukt: " + e.GetBaseException().Message); ok = false; }
        if (!ok) { watcher.Stop(); return 3; }
        Log("# verbonden en aan het luisteren, maximaal " + listenSeconds + " s");
        dropped.WaitOne(listenSeconds * 1000);
        Thread.Sleep(1500);
        watcher.Stop();
        Log("# klaar: " + notifications + " meldingen ontvangen");
        return 0;
    }
}
