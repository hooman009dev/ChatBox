export type TextPart = {type:'text';content:string}|{type:'code';lang:string;code:string}|{type:'copy';content:string};
const aliases:Record<string,string>={sh:'bash',shell:'bash',zsh:'bash',py:'python',py3:'python',python3:'python',bat:'cmd',batch:'cmd',dos:'cmd',ps:'powershell',ps1:'powershell',js:'javascript',ts:'typescript',yml:'yaml',csharp:'c#',cpp:'c++'};
export function detectCodeLanguage(value:string):string|null{
 const text=value.trim(),lines=text.split(/\r?\n/);if(!text)return null;
 if(/^#!.*\b(?:bash|sh|zsh)\b/.test(text))return 'bash';
 if(/^#!.*\bpython[\d.]*\b/.test(text))return 'python';
 if(/^@echo\s+off\b/i.test(text)||/^\s*(?:[A-Z]:\\[^\n>]*>|(?:set\s+(?:\/a\s+|\/p\s+)?["\w][^\n=]*=|(?:setlocal|endlocal)\b|goto\s+:?\w+)|if\s+(?:not\s+)?exist\b)/im.test(text))return 'cmd';
 if(/^(?:Get|Set|New|Remove|Invoke|Start|Stop|Test|Write|Import|Export)-[A-Z][\w-]*\b/m.test(text)||/^\s*\$\w+\s*=\s*(?:Get-|New-|@\{|@\()/m.test(text))return 'powershell';
 if(/^\s*(?:from\s+[\w.]+\s+import\s+\w|(?:async\s+)?def\s+\w+\s*\([^\n]*\)\s*(?:->[^\n]+)?\s*:|if\s+__name__\s*==)/m.test(text)||lines.length>1&&/^import\s+[\w.]+(?:\s+as\s+\w+)?\s*$/m.test(text)&&/^\s*(?:print\(|\w+\s*=|class\s+\w+)/m.test(text)||/^print\((?:["']|\w)[\s\S]*\)\s*$/.test(text))return 'python';
 if(/^\s*(?:export\s+)?(?:const|let|var)\s+\w+\s*=|^\s*(?:export\s+)?(?:async\s+)?function\s+\w+\s*\(/m.test(text))return /:\s*(?:string|number|boolean)\b|\binterface\s+\w+\s*\{/.test(text)?'typescript':'javascript';
 if(!/^(?:npm|python|git|node)\s+(?:is|are|was|can|for)\b/i.test(text)&&/^\s*(?:sudo\s+)?(?:apt(?:-get)?|npm|npx|pnpm|yarn|pip3?|python3?|node|git|curl|wget|docker|systemctl|chmod|chown|mkdir|cd|ls|cat|grep|rg|ssh|scp|bash)\s+\S+/m.test(text)&&(!/[\u0600-\u06ff]/.test(text)||lines.length>1))return 'bash';
 if(/^\s*(?:SELECT\s+.+\s+FROM|INSERT\s+INTO|CREATE\s+TABLE|UPDATE\s+\w+\s+SET|DELETE\s+FROM)\b/im.test(text))return 'sql';
 if((text.startsWith('{')||text.startsWith('['))&&text.length>2)try{JSON.parse(text);return 'json';}catch{}
 return null;
}
const language=(label:string,code:string)=>{const raw=label.trim().toLowerCase();return aliases[raw]||raw||detectCodeLanguage(code)||'code';};
export function parseCodeBlock(text?:string):{lang:string;code:string}|null{
 const match=text?.match(/^```([a-zA-Z0-9_+#.-]*)[ \t]*\r?\n([\s\S]*?)\r?\n?```$/);return match?{lang:language(match[1],match[2]),code:match[2]}:null;
}
export function splitTextWithCodeBlocks(text?:string):TextPart[]{
 if(!text)return [];const parts:TextPart[]=[],re=/```([a-zA-Z0-9_+#.-]*)[ \t]*\r?\n([\s\S]*?)\r?\n?```/g;let last=0;
 for(const match of text.matchAll(re)){const index=match.index!;if(index>last&&text.slice(last,index).trim())parts.push({type:'text',content:text.slice(last,index)});parts.push({type:'code',lang:language(match[1],match[2]),code:match[2]});last=index+match[0].length;}
 if(parts.length){if(last<text.length&&text.slice(last).trim())parts.push({type:'text',content:text.slice(last)});return parts;}
 const inferred=detectCodeLanguage(text);return inferred?[{type:'code',lang:inferred,code:text}]:[{type:'text',content:text}];
}
