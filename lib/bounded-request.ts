export async function readBoundedBody(request:Request, max:number) {
  const reader=request.body?.getReader();
  if (!reader) throw new SyntaxError("Missing body");
  const chunks:Uint8Array[]=[];
  let size=0;
  try {
    while (true) {
      const {value,done}=await reader.read();
      if(done) break;
      size+=value.length;
      if(size>max){ await reader.cancel(); throw new RangeError("Body too large"); }
      chunks.push(value);
    }
  } finally { reader.releaseLock(); }
  return Buffer.concat(chunks,size);
}
