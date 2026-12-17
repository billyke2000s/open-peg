import ghidra.app.script.GhidraScript;
import ghidra.app.decompiler.*;
import ghidra.program.model.listing.Function;
import java.io.*;
import java.nio.file.*;
public class ExportPeggle extends GhidraScript {
 public void run() throws Exception {
  Path dir=Paths.get(getScriptArgs()[0]);Files.createDirectories(dir);
  DecompInterface d=new DecompInterface();d.toggleSyntaxTree(false);d.toggleCCode(true);
  if(!d.openProgram(currentProgram))throw new IOException(d.getLastMessage());
  int count=0,ok=0;
  try(PrintWriter index=new PrintWriter(Files.newBufferedWriter(dir.resolve("functions.tsv")));PrintWriter out=new PrintWriter(Files.newBufferedWriter(dir.resolve("game.c")))){
   index.println("address\tname\tstatus\tdetail");
   out.println("/* Ghidra pseudocode. Recovered types and names may be incorrect. */");
   for(Function f:currentProgram.getFunctionManager().getFunctions(true)){
    monitor.checkCancelled();count++;
    String key=f.getEntryPoint()+"\t"+f.getName()+"\t";
    try {
     DecompileResults r=d.decompileFunction(f,15,monitor);
     if(r.decompileCompleted()&&r.getDecompiledFunction()!=null){
      out.println("\n/* ENTRY "+f.getEntryPoint()+" */");out.println(r.getDecompiledFunction().getC());ok++;
      index.println(key+"ok\t");
     }else index.println(key+"failed\t"+String.valueOf(r.getErrorMessage()).replaceAll("\\s+"," "));
    }catch(Exception ex){index.println(key+"failed\t"+ex.toString().replaceAll("\\s+"," "));}
    if(count%100==0){index.flush();out.flush();}
   }
  }finally{d.dispose();}
  Files.writeString(dir.resolve("summary.txt"),"Detected functions "+count+"\nExported "+ok+"\nFailed "+(count-ok)+"\n");
 }
}
