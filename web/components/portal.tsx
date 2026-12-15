"use client"
import {createContext,useContext,useEffect,useState,useRef, type ReactNode} from "react"
import {createStore,get,update} from "idb-keyval"
import type {Catalog} from "@/lib/model"
import {emptyShelf,readShelf,changeShelf,type ShelfChange,type Shelf} from "@/lib/shelf"

type StorageState="reading"|"local"|"temporary"
type AssistantSeed={focus?:string, industry?:string}
interface PortalState{
 catalog:Catalog
 shelf:Shelf
 change:(action:ShelfChange)=>void
 storage:StorageState
 say:(message:string)=>void
 assistant:AssistantSeed|null
 ask:(seed:AssistantSeed|null)=>void
 onlineModel:boolean
 notice?:string
}
const Portal=createContext<PortalState|null>(null)
export function usePortal(){
 const ctx=useContext(Portal)
 if(!ctx) throw Error('缺少展览上下文')
 return ctx
}
const storageKey="workbench-v1"
export function PortalProvider({catalog,onlineModel,children}:{catalog:Catalog;onlineModel:boolean;children:ReactNode}){
 const [shelf,setShelf]=useState(emptyShelf)
 const [storage,setStorage]=useState<StorageState>("reading")
 const [notification,setNotification]=useState<{message:string}>()
 const [assistant,ask]=useState<AssistantSeed|null>(null)
 const store=useRef<ReturnType<typeof createStore>|null>(null)
 const last=useRef(shelf)
 const dirty=useRef(0)
 const channel=useRef<BroadcastChannel|null>(null)
 useEffect(()=>{
  const pointer=()=>{document.documentElement.dataset.input="pointer"}
  const keyboard=()=>{document.documentElement.dataset.input="keyboard"}
  window.addEventListener("pointerdown",pointer,true)
  window.addEventListener("keydown",keyboard,true)
  return ()=>{
    window.removeEventListener("pointerdown",pointer,true)
    window.removeEventListener("keydown",keyboard,true)
  }
 },[])
 useEffect(()=>{
   let mounted=true
   const localOnly=()=>{if(mounted) setStorage("temporary")}
   const load=async()=>{
    try{
     const db=store.current??=createStore('grad-compass','student')
     const start=dirty.current
     const data=readShelf(await get(storageKey,db))
     if(mounted && start===dirty.current){
       setShelf(last.current=data)
       setStorage('local')
     }
    }catch{localOnly()}
   }
   load()
   try{
     channel.current=new BroadcastChannel("grad-compass-shelf")
     channel.current.onmessage=()=>{void load()}
   }catch{/* 单一标签页仍可离线保存 */}
   return ()=>{mounted=false;channel.current?.close();channel.current=null}
 },[])
 useEffect(()=>{
   if(!notification)return
   let timer:ReturnType<typeof setTimeout>|undefined
   const sync=()=>{
    clearTimeout(timer)
    if(!document.hidden)timer=setTimeout(()=>setNotification(undefined),2850)
   }
   sync()
   document.addEventListener("visibilitychange",sync)
   return ()=>{clearTimeout(timer);document.removeEventListener("visibilitychange",sync)}
 },[notification])
 function say(message:string){setNotification({message})}
 function change(action:ShelfChange){
   if(storage==='reading')return
   const current=last.current
   const next=changeShelf(current,action)
   if(action.type==='compare' && action.on && current===next && !current.compared.includes(action.id)){
    say("最多对比 3 个方向，请先在工作台移除一项")
    return
   }
   if(action.type==='save')say(action.on?"已加入我的收藏":"已取消收藏")
   if(action.type==='compare')say(action.on?"已加入方向对比":"已移出方向对比")
   if(action.type==='discard')say("已清除这份草稿")
   if(action.type==='reset')say("已清空本机工作台")
   last.current=next
   setShelf(next)
   dirty.current++
   if(storage==='temporary'||!store.current)return
   // Apply a single operation in an IndexedDB transaction. Avoid clobbering other tabs.
   const serial=dirty.current
   let stored=next
   update(storageKey,value=>stored=changeShelf(readShelf(value),action),store.current).then(()=>{
    if(serial===dirty.current && JSON.stringify(next)!==JSON.stringify(stored))setShelf(last.current=stored)
    channel.current?.postMessage('sync')
   }).catch(()=>setStorage('temporary'))
 }
 return <Portal.Provider value={{catalog,onlineModel,shelf,storage,change,say,assistant,ask,notice:notification?.message}}>
  {storage==='temporary'&&<div className="save-warning" role="alert">浏览器无法保存，内容仅保留在当前页面。离开前请导出或复制。</div>}
  {children}
  <div role="status" aria-live="polite" className="toast-area">{notification&&<span key={notification.message}>{notification.message}</span>}</div>
 </Portal.Provider>
}
