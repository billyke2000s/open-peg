import ghidra.app.script.GhidraScript;
import ghidra.app.decompiler.*;
import java.nio.file.*;
public class RetryPeggle extends GhidraScript {
 public void run() throws Exception {
  Path dir=Paths.get(getScriptArgs()[0]);
  for(String row:Files.readAllLines(dir.resolve("functions.tsv"))){
   String[] fields=row.split("\t");
   if(!fields[2].equals("failed"))continue;
   var f=getFunctionAt(toAddr(fields[0]));
   for(String style:new String[]{"decompile","normalize","firstpass"}){
    DecompInterface d=new DecompInterface();
    try{
     d.setSimplificationStyle(style);d.openProgram(currentProgram);
     var r=d.decompileFunction(f,60,monitor);
     if(r.decompileCompleted()&&r.getDecompiledFunction()!=null){
      String code=r.getDecompiledFunction().getC();
      Files.writeString(dir.resolve("retry.c"),"/* Retry style "+style+" */\n/* ENTRY "+fields[0]+" */\n"+code);break;
     }
    }catch(Exception e){println(e.toString());}finally{d.dispose();}
   }
  }
 }
}
