export const OUTPUT_WINDOW=131072;
// A rolling display window, never a reason to stop the user's Python program.
export class OutputBuffer {
 constructor(){this.text='';this.truncated=false;}
 append(text,truncated=false){
  this.truncated ||= truncated;
  if(text.length>=OUTPUT_WINDOW){this.truncated ||= text.length>OUTPUT_WINDOW||this.text.length>0;this.text=text.slice(-OUTPUT_WINDOW);}
  else {this.text+=text;if(this.text.length>OUTPUT_WINDOW){this.text=this.text.slice(-OUTPUT_WINDOW);this.truncated=true;}}
  const first=this.text.charCodeAt(0);if(first>=0xdc00&&first<=0xdfff)this.text=this.text.slice(1);
 }
 take(){const value={text:this.text,truncated:this.truncated};this.text='';this.truncated=false;return value;}
}
