// Isolate the background program from the stdio transport on Windows.
// Blender Lab sends --background, the file and its own --python-expr.
using System;
using System.Diagnostics;
class BlenderBatch {
  static int Main() {
    string args=Environment.CommandLine;
    int i=args.IndexOf("--background ",StringComparison.Ordinal);
    if(i<0)return 2;
    var start=new ProcessStartInfo(Environment.GetEnvironmentVariable("MJU_BLENDER"),
        "--factory-startup "+args.Substring(i));
    start.UseShellExecute=false;
    start.CreateNoWindow=true;
    start.RedirectStandardInput=true;
    using(var process=Process.Start(start)){
      process.StandardInput.Close();
      process.WaitForExit();
      return process.ExitCode;
    }
  }
}
