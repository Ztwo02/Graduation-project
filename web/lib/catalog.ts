import { Pool } from "pg"
import works from "../../content/works.json"
import directions from "../../content/directions.json"
import industries from "../../content/industries.json"
import {parseCatalog,published,type Catalog} from "./model"

export const localCatalog=parseCatalog({works,directions,industries})
let db:Pool | undefined
export function pool(){
 if (!process.env.DATABASE_URL) throw Error("需要配置 DATABASE_URL")
 return db??=new Pool({connectionString:process.env.DATABASE_URL,max:5,idleTimeoutMillis:20000,connectionTimeoutMillis:4500})
}
export async function getCatalog():Promise<Catalog>{
 if (!process.env.DATABASE_URL) return published(localCatalog)
 const {rows}=await pool().query("SELECT content FROM grad_catalog WHERE name='current'")
 if (!rows[0]) throw Error("数据库未导入作品，请运行 npm run db:import")
 // Do not fall back to a stale dataset when a curator pauses a work.
 return published(parseCatalog(rows[0].content))
}
