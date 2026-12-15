import type {Metadata} from "next"
import {getCatalog} from "@/lib/catalog"
import {PortalProvider} from "@/components/portal"
import {Header,Footer} from "@/components/header"
import "./globals.css"

export const dynamic="force-dynamic"
export const metadata:Metadata={
 title:{default:"毕设指南针 · 毕业作品展",template:"%s · 毕设指南针"},
 description:"从真实的毕业作品读懂行业，发现适合自己的毕设与论文方向，整理成可与导师讨论的一页纸。",
 robots:{index:false,follow:false}
}
export default async function Layout({children}:{children:React.ReactNode}){
 const catalog=await getCatalog()
 return <html lang="zh-CN">
  <head><link rel="preload" as="font" type="font/woff2" href="/fonts/exhibit.woff2" crossOrigin="anonymous"/></head>
  <body>
   <PortalProvider catalog={catalog} onlineModel={Boolean(process.env.DASHSCOPE_API_KEY)}>
    <Header/>
    <main id="main" tabIndex={-1}>{children}</main>
    <Footer/>
   </PortalProvider>
  </body>
 </html>
}
