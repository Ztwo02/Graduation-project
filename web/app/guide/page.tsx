import Link from "next/link"
import {ArrowRight} from "lucide-react"
import {AskButton} from "@/components/common"
export const metadata={title:"选题指南"}

const guidance=[
 {id:'start',name:'找到问题',headline:"把大方向缩到一个具体问题",paras:[
  "“智慧校园”可以指很多事。先选一个人、一种场景和一个能观察的困难。比如，新生到校时，如何从宿舍找到今晚仍在报名的讲座？",
  "问清学院接受的成果形式。计算机专业可以检验检索的准确性，设计专业可以比较两种地图的辨识度，经管专业可以调查报名中断的原因。同一场景，论证方法并不相同。"
 ],to:"/industries?industry=campus",text:"对照教育校园的三个方向"},
 {id:'evidence',name:'收录标准',headline:"看原作，也看证据从哪里来",paras:[
  "“高校公开”指校方展览、院系页面或高校论文库里能查到的记录。“作者自述”指项目作者明确说明是毕业设计的公开项目。两类来源分别标注，作者自述没有校方背书。无法确认的年份和院校不显示。",
  "展览标题有时为方便浏览做了缩写或翻译。请在原作档案里核对原题、作者和来源。所有封面均为 AI 策展配图，点击“查看原作”可前往学校或作者的页面。行业观察里的产品只用来认识实际场景。",
  "公开可读不代表允许复制。记录来源、访问日期和真正借鉴的部分，引用或复用代码、文字、图片之前先核对许可。发现信息错误或希望撤下作品，请在受控试用时将原作链接和说明交给现场负责人。"
 ],to:"/#exhibits",text:"回到作品展核对原作"},
 {id:'check',name:"判断可行性",headline:"先检查最容易让项目停下来的条件",paras:[
  "把还剩几周、能用多少钱、会什么技能、能否招募受访者写下来。推荐中“入门”通常只需一项核心技能，“进阶”需要把多项方法串起来，“挑战”多涉及设备、场地或复杂验证。估算只覆盖建议的最小范围，不保证通过开题。",
  "例如做文物导览，拿不到场馆授权时，可以自编十条藏品样例来检验检索逻辑。样例只能证明功能是否按预期运行，不能据此宣称真实观众更满意。需要调研时，请先确认校内审批和知情同意要求。",
  "在一周内跑通最小实验。写下什么结果会让你放弃或改题，再去比较其他方向。"
 ],to:"/desk?tab=compare",text:"查看方向对比"},
 {id:'mentor',name:"与导师讨论",headline:"把不确定的地方留给讨论",paras:[
  "把喜欢的作品放进灵感清单，每件写一句“我想借鉴什么”。最多选三个方向，比较可验证的问题、交付成果、需要的资源和最坏情况下的备选方案。",
  "选定一个方向，写出自己准备改变的部分和想请导师确认的问题。讨论单按方向分开保存，可导出一页 PDF。它是开题前的讨论材料，正式提交时仍需按学校要求自行完成研究与写作。"
 ],to:"/desk?tab=brief",text:"整理我的讨论单"},
 {id:'privacy',name:"隐私与 AI",headline:"决定是否使用 AI",paras:[
  "先和导师确认所在学校、院系、课程的规定。仅在允许的环节使用，记录使用范围并按要求披露。即使不开启模型，也能看作品、手动匹配、比较和导出。",
  "本机保存收藏、笔记、对比和讨论单。不同设备或浏览器之间不会自动同步。共用电脑时先导出，再到工作台清空本机内容。清除浏览器网站数据可能导致草稿丢失。",
  "无模型配置时，选题面板在浏览器中按条件匹配。接入模型后仍由你选择是否启用。请勿填写姓名、学号、联系方式、原始访谈、未发表论文或企业资料。点击原作链接将前往第三方网站。"
 ],to:"/desk",text:"管理本机内容"},
]

export default function Page(){
 return <div className="wrap guide subpage">
  <div className="guide-header"><h1>选题指南</h1><AskButton text="帮我缩小范围" className="btn ai-btn"/></div>
  <div className="guide-wrap">
   <nav aria-label="指南目录">{guidance.map(g=><a href={'#'+g.id} key={g.id}>{g.name}</a>)}</nav>
   <article>{guidance.map(g=><section key={g.id} id={g.id}><h2>{g.headline}</h2>{g.paras.map(p=><p key={p}>{p}</p>)}<Link className="line-link" href={g.to}>{g.text}<ArrowRight size={16}/></Link></section>)}</article>
  </div>
 </div>
}
