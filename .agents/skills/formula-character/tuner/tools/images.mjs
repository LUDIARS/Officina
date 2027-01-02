// 画像から、絵に要らない情報(撮影した物や場所、作った道具、言葉)を外す。画素には触らない。
export function bare(b){return b[0]==0xFF&&b[1]==0xD8?jpg(b):b.readUInt32BE(0)==0x89504E47?png(b):(()=>{throw Error('JPEG か PNG ではない')})()}
function jpg(b){const out=[b.subarray(0,2)];let i=2;
 while(i<b.length){if(b[i]!=0xFF)throw Error('JPEG の区切りが読めない');const m=b[i+1];if(m==0xFF){i++;continue}
  const n=b.readUInt16BE(i+2);if(m==0xDA){const end=b.lastIndexOf(Buffer.from([0xFF,0xD9]));if(end<0)throw Error('JPEG の終わりが無い');out.push(b.subarray(i,end+2));return Buffer.concat(out)} // 終わりの後に付いた物も落とす
  if(m<0xE0||m==0xE0||m==0xEE||m>0xEF&&m!=0xFE)out.push(b.subarray(i,i+2+n)); // APP0(形式の印)と APP14(色の並び)だけ残す
  i+=2+n}
 throw Error('JPEG が途中で切れている')}
const PNG=new Set(['IHDR','PLTE','tRNS','IDAT','IEND','sRGB','gAMA','cHRM']);
function png(b){const out=[b.subarray(0,8)];let i=8;
 while(i<b.length){const n=b.readUInt32BE(i),t=b.toString('latin1',i+4,i+8);if(PNG.has(t))out.push(b.subarray(i,i+12+n));i+=12+n;if(t=='IEND')return Buffer.concat(out)}
 throw Error('PNG が途中で切れている')}
