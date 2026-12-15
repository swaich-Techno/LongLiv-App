import links from "./links.json";
export function GET(){
  return Response.json(links,{headers:{"Cache-Control":"public, max-age=300"}});
}
