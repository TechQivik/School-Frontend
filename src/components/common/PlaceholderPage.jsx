import { Construction } from 'lucide-react'
export default function PlaceholderPage({ title }) {
  return <div className="placeholder-card"><div className="placeholder-icon"><Construction size={25}/></div><h2>{title}</h2><p>This section is scaffolded for the next development phase. Its navigation and protected route are ready.</p></div>
}
