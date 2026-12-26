# Écrit une ligne "pid|chemin de l'exe|jeu Steam en cours|état d'affichage" dès que l'un d'eux change.
# Lancé une seule fois par main.js : remplace les requêtes au registre toutes les 3 secondes.
# État d'affichage : 3 = un jeu Direct3D tourne en plein écran exclusif (rien ne peut s'afficher par-dessus).
# -App : numéro du programme PSSN. -Essai : une seule ligne puis « recul ok », pour les tests.
param([int]$App = 0, [switch]$Essai)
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
# En jeu, F6 reste par-dessus le jeu. Quand tu passes sur une autre fenêtre (Alt+Tab), elle se glisse juste derrière, au lieu de la couvrir.
# À part et protégé : si Windows refuse, le suivi du jeu continue sans lui.
$recul = $false
try {
Add-Type @"
using System;
using System.Runtime.InteropServices;
public class ReculF6 {
  delegate bool Visite(IntPtr h, IntPtr p);
  [DllImport("user32.dll")] static extern bool EnumWindows(Visite v, IntPtr p);
  [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
  [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32.dll")] static extern int GetWindowLong(IntPtr h, int n);
  [DllImport("user32.dll")] static extern bool SetWindowPos(IntPtr h, IntPtr apres, int x, int y, int l, int t, uint f);
  public static void Derriere(int app) {
    IntPtr devant = GetForegroundWindow(); uint p0; GetWindowThreadProcessId(devant, out p0);
    if (devant == IntPtr.Zero || p0 == (uint)app) return;
    EnumWindows(delegate(IntPtr h, IntPtr p) {
      uint pid; GetWindowThreadProcessId(h, out pid);
      if (pid == (uint)app && IsWindowVisible(h) && (GetWindowLong(h, -20) & 0x08000008) == 0x00000008) // au-dessus de tout, mais pas l'overlay ni les notifications (jamais activables)
        SetWindowPos(h, devant, 0, 0, 0, 0, 0x0213); // sans bouger, sans changer de taille, sans l'activer
      return true;
    }, IntPtr.Zero);
  }
}
"@
$recul = $true
} catch {}
$cle = "HKEY_CURRENT_USER\Software\Valve\Steam"
$dernier = ""
while ($true) {
  $appid = 0
  try { $appid = [int]([Microsoft.Win32.Registry]::GetValue($cle, "RunningAppID", 0)) } catch {} # appel .NET direct : bien plus léger que Get-ItemProperty, 4 fois par seconde
  $morceaux = [PremierPlan]::Actuel().Split("|")
  # un jeu tourne, et tu es sur une fenêtre qui n'est ni lui ni PSSN
  if ($recul -and $appid -and $App -and $morceaux[1] -and $morceaux[1] -notlike "*\steamapps\common\*") { try { [ReculF6]::Derriere($App) } catch {} }
  $ligne = $morceaux[0] + "|" + $morceaux[1] + "|" + $appid + "|" + $morceaux[2]
  if ($ligne -ne $dernier) { [Console]::Out.WriteLine($ligne); [Console]::Out.Flush(); $dernier = $ligne }
  if ($Essai) { if ($recul) { [ReculF6]::Derriere($App); [Console]::Out.WriteLine("recul ok") }; exit }
  Start-Sleep -Milliseconds 250
}
