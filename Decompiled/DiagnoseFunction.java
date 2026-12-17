import ghidra.app.script.GhidraScript;
import ghidra.app.decompiler.*;
import ghidra.program.model.listing.Function;
import java.nio.file.*;

public class DiagnoseFunction extends GhidraScript {
  public void run() throws Exception {
    String address = getScriptArgs()[0];
    Function f = getFunctionAt(toAddr(address));
    if (f == null) throw new IllegalArgumentException("No function at " + address);
    Path out = Paths.get(getScriptArgs()[1]);
    StringBuilder report = new StringBuilder();
    report.append("name=").append(f.getName()).append("\nbodyBytes=")
      .append(f.getBody().getNumAddresses()).append("\n");
    for (String style : new String[]{"decompile"}) {
      DecompInterface d = new DecompInterface();
      try {
        d.setSimplificationStyle(style);
        DecompileOptions options = new DecompileOptions();
        options.setMaxPayloadMBytes(512);
        options.setMaxInstructions(300000);
        options.setMaxJumpTableEntries(8192);
        d.setOptions(options);
        d.toggleSyntaxTree(false);
        d.toggleCCode(true);
        boolean opened = d.openProgram(currentProgram);
        report.append("style=").append(style).append(" opened=").append(opened).append("\n");
        DecompileResults r = d.decompileFunction(f, 180, monitor);
        report.append("completed=").append(r.decompileCompleted())
          .append(" timedOut=").append(r.isTimedOut())
          .append(" high=").append(r.getHighFunction() != null)
          .append(" func=").append(r.getDecompiledFunction() != null)
          .append(" markup=").append(r.getCCodeMarkup() != null)
          .append(" error=").append(r.getErrorMessage())
          .append(" last=").append(d.getLastMessage()).append("\n");
        if (r.decompileCompleted() && r.getCCodeMarkup() != null) {
          Files.writeString(out, "/* ENTRY " + address + " STYLE " + style + " */\n" + r.getCCodeMarkup().toString());
          report.append("wrote=").append(out).append("\n");
          break;
        }
      } catch (Throwable e) {
        report.append("exception=").append(e).append("\n");
      } finally { d.dispose(); }
    }
    Files.writeString(out.resolveSibling("diagnose-" + address + ".txt"), report.toString());
    println(report.toString());
  }
}
