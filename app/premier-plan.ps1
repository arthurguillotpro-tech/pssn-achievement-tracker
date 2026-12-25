# Écrit une ligne "pid|chemin de l'exe|jeu Steam en cours|état d'affichage" dès que l'un d'eux change.
# Lancé une seule fois par main.js : remplace les requêtes au registre toutes les 3 secondes.
# État d'affichage : 3 = un jeu Direct3D tourne en plein écran exclusif (rien ne peut s'afficher par-dessus).
Add-Type @"
using System;
using System.Text;
using System.Runtime.InteropServices;
public class PremierPlan {
  [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
  [DllImport("kernel32.dll")] static extern IntPtr OpenProcess(uint acces, bool herite, uint pid);
  [DllImport("kernel32.dll", CharSet = CharSet.Unicode)] static extern bool QueryFullProcessImageName(IntPtr h, uint f, StringBuilder s, ref uint n);
  [DllImport("kernel32.dll")] static extern bool CloseHandle(IntPtr h);
  [DllImport("shell32.dll")] static extern int SHQueryUserNotificationState(out int etat);
  public static string Actuel() {
    uint pid; GetWindowThreadProcessId(GetForegroundWindow(), out pid);
    string chemin = "";
    IntPtr h = OpenProcess(0x1000, false, pid); // PROCESS_QUERY_LIMITED_INFORMATION : marche aussi sur les jeux lancés en admin
    if (h != IntPtr.Zero) {
      var sb = new StringBuilder(1024); uint n = 1024;
      if (QueryFullProcessImageName(h, 0, sb, ref n)) chemin = sb.ToString();
      CloseHandle(h);
    }
    int etat = 0; SHQueryUserNotificationState(out etat);
    return pid + "|" + chemin + "|" + etat;
  }
}
"@
$cle = "HKEY_CURRENT_USER\Software\Valve\Steam"
$dernier = ""
while ($true) {
  $appid = 0
  try { $appid = [int]([Microsoft.Win32.Registry]::GetValue($cle, "RunningAppID", 0)) } catch {} # appel .NET direct : bien plus léger que Get-ItemProperty, 4 fois par seconde
  $morceaux = [PremierPlan]::Actuel().Split("|")
  $ligne = $morceaux[0] + "|" + $morceaux[1] + "|" + $appid + "|" + $morceaux[2]
  if ($ligne -ne $dernier) { [Console]::Out.WriteLine($ligne); [Console]::Out.Flush(); $dernier = $ligne }
  Start-Sleep -Milliseconds 250
}
