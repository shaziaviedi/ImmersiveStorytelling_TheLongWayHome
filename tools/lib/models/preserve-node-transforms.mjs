// glTF-Transform omits near-identity TRS values at its default epsilon. FBX leaf
// joints contain tiny authored rotations; keep them exactly for rig verification.
export function preserveNodeTransforms(binary,document){
 const input=Buffer.from(binary),oldLength=input.readUInt32LE(12),json=JSON.parse(input.subarray(20,20+oldLength));
 document.getRoot().listNodes().forEach((node,i)=>{const d=json.nodes[i];for(const [key,value,identity]of [['translation',node.getTranslation(),[0,0,0]],['rotation',node.getRotation(),[0,0,0,1]],['scale',node.getScale(),[1,1,1]]])if(!d[key]&&value.some((v,k)=>v!==identity[k]))d[key]=value;});
 const text=Buffer.from(JSON.stringify(json)),length=Math.ceil(text.length/4)*4,chunk=Buffer.alloc(length,32);text.copy(chunk);
 const rest=input.subarray(20+oldLength),output=Buffer.alloc(20+length+rest.length);input.copy(output,0,0,20);output.writeUInt32LE(output.length,8);output.writeUInt32LE(length,12);chunk.copy(output,20);rest.copy(output,20+length);return output;
}
