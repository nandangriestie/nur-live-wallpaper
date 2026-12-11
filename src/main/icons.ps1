param([string]$InFile, [string]$OutDir)
# Ekstrak ikon resolusi tinggi (256px) dari file/shortcut via IShellItemImageFactory.
$ErrorActionPreference = 'SilentlyContinue'
Add-Type -AssemblyName System.Drawing
Add-Type -TypeDefinition @"
using System;
using System.Drawing;
using System.Drawing.Imaging;
using System.Runtime.InteropServices;
public static class NurIcon {
  [StructLayout(LayoutKind.Sequential)] public struct SIZE { public int cx; public int cy; }
  [ComImport, Guid("bcc18b79-ba16-442f-80c4-8a59c30c463b"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
  interface IShellItemImageFactory { [PreserveSig] int GetImage(SIZE size, int flags, out IntPtr phbm); }
  [DllImport("shell32.dll", CharSet = CharSet.Unicode, PreserveSig = false)]
  static extern void SHCreateItemFromParsingName(string path, IntPtr pbc, [MarshalAs(UnmanagedType.LPStruct)] Guid riid, [MarshalAs(UnmanagedType.Interface)] out IShellItemImageFactory ppv);
  [DllImport("gdi32.dll")] static extern bool DeleteObject(IntPtr h);
  public static bool Save(string path, string outPng, int size) {
    IShellItemImageFactory f;
    SHCreateItemFromParsingName(path, IntPtr.Zero, new Guid("bcc18b79-ba16-442f-80c4-8a59c30c463b"), out f);
    IntPtr hbm;
    SIZE s; s.cx = size; s.cy = size;
    if (f.GetImage(s, 0x1 | 0x4, out hbm) != 0) { if (f.GetImage(s, 0x1, out hbm) != 0) return false; }
    try {
      using (Bitmap src = Image.FromHbitmap(hbm)) {
        Rectangle r = new Rectangle(0, 0, src.Width, src.Height);
        BitmapData d = src.LockBits(r, ImageLockMode.ReadOnly, src.PixelFormat);
        using (Bitmap argb = new Bitmap(d.Width, d.Height, d.Stride, PixelFormat.Format32bppArgb, d.Scan0)) {
          using (Bitmap copy = new Bitmap(argb)) {
            src.UnlockBits(d);
            // bila tidak ada alpha sama sekali, simpan apa adanya
            copy.Save(outPng, ImageFormat.Png);
          }
        }
      }
      return true;
    } finally { DeleteObject(hbm); }
  }
}
"@ -ReferencedAssemblies System.Drawing

$items = Get-Content -Raw -LiteralPath $InFile | ConvertFrom-Json
$result = @{}
foreach ($it in $items) {
  try {
    $out = Join-Path $OutDir ($it.id + '.png')
    if ([NurIcon]::Save($it.path, $out, 96)) { $result[$it.id] = $out }
  } catch { }
}
$result | ConvertTo-Json -Compress
