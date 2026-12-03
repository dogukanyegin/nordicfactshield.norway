// RFC 4180-style CSV, with strict header and column validation.
// This export represents nullable author/date/files as empty fields.
export const CSV_SHA256 = "2d19dbb78c16af50565c540122158d90ad22a688dc2da7cfd91ea398e5e2856d";
export const CSV_COUNT = 476;
export const CSV_EVIDENCE_COUNT = 3368;
export function parseArchiveCsv(input: string) {
  const records: string[][] = [];
  let record: string[] = [], field = "", state: "start"|"plain"|"quoted"|"closed" = "start";
  const pushField = () => { record.push(field); field = ""; state = "start"; };
  const pushRecord = () => { pushField(); records.push(record); record = []; };
  for (let i=0;i<input.length;i++) {
    const ch=input[i];
    if (state==="quoted") {
      if (ch==='"') {
        if (input[i+1]==='"') {field+='"';i++;}
        else state="closed";
      } else field+=ch;
      continue;
    }
    if(ch===","){pushField();continue;}
    if(ch==="\r"||ch==="\n"){if(ch==="\r"&&input[i+1]==="\n")i++;pushRecord();continue;}
    if(state==="closed")throw Error("Unexpected character after CSV quote");
    if(ch==='"'){if(state!=="start")throw Error("Unexpected CSV quote");state="quoted";}
    else {field+=ch;state="plain";}
  }
  if(state==="quoted")throw Error("Unterminated CSV field");
  if(state!=="start"||record.length||field.length)pushRecord();
  const header=records.shift();
  if(header?.join(",")!=="id,title,author,content,date,files")throw Error("Invalid CSV header");
  const ids=new Set<number>();
  return records.map(r=>{
    if(r.length!==6||!/^(0|[1-9]\d*)$/.test(r[0]))throw Error("Invalid CSV record");
    const id=Number(r[0]);if(!Number.isSafeInteger(id)||ids.has(id))throw Error("Invalid or duplicate ID");
    ids.add(id);
    const files=r[5]===""?null:JSON.parse(r[5]);
    if(files!==null&&(!Array.isArray(files)||!files.every(f=>typeof f==="string")))throw Error("Invalid evidence references");
    return {id,title:r[1],author:r[2]||null,content:r[3],date:r[4]||null,files:files as string[]|null};
  });
}
export function assertArchiveCounts(rows: ReturnType<typeof parseArchiveCsv>) {
  if(rows.length!==CSV_COUNT||rows.reduce((n,row)=>n+(row.files?.length??0),0)!==CSV_EVIDENCE_COUNT)
    throw Error("Incomplete CSV archive");
}
