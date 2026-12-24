using System;
using System.Diagnostics;
using System.IO;
using System.Reflection;
using System.Windows.Forms;
[assembly: AssemblyTitle("MJU Life")]
[assembly: AssemblyProduct("闽大同游")]
[assembly: AssemblyVersion("0.7.6.0")]
internal static class App {
    [STAThread] static int Main(string[] args) {
        try {
            string dir=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"MjuLife07");
            Directory.CreateDirectory(dir);
            string html=Path.Combine(dir,"MJU-Life.html");
            string draft=Path.Combine(dir,Guid.NewGuid().ToString("N")+".tmp");
            try {
                using(Stream asset=Assembly.GetExecutingAssembly().GetManifestResourceStream("game")){
                    using(var file=new FileStream(draft,FileMode.CreateNew,FileAccess.Write))asset.CopyTo(file);
                }
                if(File.Exists(html))File.Copy(draft,html,true);
                else File.Move(draft,html);
            } finally {if(File.Exists(draft))File.Delete(draft);}
            if(args.Length>0 && args[0]=="--extract-only")return 0;
            foreach(string root in new string[]{Environment.GetFolderPath(Environment.SpecialFolder.ProgramFilesX86),Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles)}){
                foreach(string product in new string[]{@"Microsoft\Edge\Application\msedge.exe",@"Google\Chrome\Application\chrome.exe"}){
                    string exe=Path.Combine(root,product);
                    if(!File.Exists(exe))continue;
                    Process.Start(exe,"--app=\""+new Uri(html).AbsoluteUri+"\" --start-maximized");
                    return 0;
                }
            }
            Process.Start(new ProcessStartInfo(html){UseShellExecute=true});
            return 0;
        } catch (Exception e) {
            if(args.Length>0 && args[0]=="--extract-only"){Console.Error.WriteLine(e);return 1;}
            MessageBox.Show("请直接打开离线版网页。\n"+e.Message,"闽大同游");
            return 1;
        }
    }
}
