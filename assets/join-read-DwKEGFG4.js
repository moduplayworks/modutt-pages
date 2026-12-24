import{cv as o,cx as t}from"./index-DB-rxQv9.js";async function n(e,a,i){i.length&&(await o.readNotifications(i),await e.invalidateQueries({queryKey:t(a)}))}export{n as r};
