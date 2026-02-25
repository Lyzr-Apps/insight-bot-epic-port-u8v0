'use client'

import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react'
import { callAIAgent, uploadFiles } from '@/lib/aiAgent'
import { uploadAndTrainDocument } from '@/lib/ragKnowledgeBase'
import { copyToClipboard } from '@/lib/clipboard'
import parseLLMJson from '@/lib/jsonParser'
import { cn } from '@/lib/utils'

import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Separator } from '@/components/ui/separator'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Switch } from '@/components/ui/switch'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { Progress } from '@/components/ui/progress'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'

import {
  FiUploadCloud,
  FiFile,
  FiX,
  FiTrash2,
  FiHome,
  FiBookOpen,
  FiChevronsLeft,
  FiChevronsRight,
  FiCopy,
  FiCheck,
  FiSearch,
  FiChevronDown,
  FiChevronUp,
  FiBarChart2,
  FiFileText,
  FiLayers,
  FiTrendingUp,
  FiShield,
  FiBriefcase,
  FiAward,
  FiArrowLeft,
  FiSave,
  FiClock,
  FiCheckCircle,
  FiAlertCircle,
  FiLoader
} from 'react-icons/fi'

// --- Constants ---
const MANAGER_AGENT_ID = '699f1beeffb707ebc4443026'
const RAG_ID = '699f1b9aa098de59fa400f56'

const AGENTS = [
  { id: '699f1beeffb707ebc4443026', name: 'Research Orchestrator', role: 'Manager - coordinates all sub-agents' },
  { id: '699f1baecd254d6e33e91d1a', name: 'Insight Extraction Agent', role: 'Extracts competitive, technical & business insights' },
  { id: '699f1bc2d5b1b4a241025a0e', name: 'Synthesis & Comparison Agent', role: 'Synthesizes and cross-references findings' },
  { id: '699f1bd3d5b1b4a241025a10', name: 'Citation & Reference Agent', role: 'Generates proper citations and references' },
]

// --- Types ---
interface InsightItem {
  insight: string
  source: string
  confidence: string
  citation_id: string
}

interface ConsensusItem {
  point: string
  sources: string[]
}

interface ContradictionItem {
  topic: string
  details: string
}

interface GapItem {
  topic: string
  description: string
}

interface ActionableInsight {
  insight: string
  category: string
  rationale: string
}

interface Citation {
  citation_id: string
  apa_format: string
  ieee_format: string
}

interface ComparativeAnalysis {
  consensus: ConsensusItem[]
  contradictions: ContradictionItem[]
  gaps: GapItem[]
}

interface ResearchBriefResponse {
  research_topic: string
  executive_summary: string
  sources_analyzed: number
  competitive_intelligence: InsightItem[]
  technical_feasibility: InsightItem[]
  business_model_implications: InsightItem[]
  comparative_analysis: ComparativeAnalysis
  top_actionable_insights: ActionableInsight[]
  citations: Citation[]
  reference_list: string[]
  research_quality_assessment: string
}

interface SavedBrief {
  id: string
  topic: string
  date: string
  sourcesCount: number
  processingTime: number
  data: ResearchBriefResponse
}

type ScreenType = 'dashboard' | 'results' | 'library'
type StatusType = 'info' | 'success' | 'error'

// --- Sample Data ---
const SAMPLE_BRIEF: ResearchBriefResponse = {
  research_topic: 'AI-Powered Supply Chain Optimization for E-Commerce',
  executive_summary: 'This research brief synthesizes findings from 5 academic papers and industry reports on AI-driven supply chain optimization in the e-commerce sector. Key findings indicate that machine learning models can reduce inventory carrying costs by 15-30%, while predictive demand forecasting improves order fulfillment rates by up to 25%. However, implementation costs and data quality remain significant barriers. The competitive landscape shows Amazon and Alibaba leading with proprietary systems, creating opportunities for SaaS solutions targeting mid-market retailers.',
  sources_analyzed: 5,
  competitive_intelligence: [
    { insight: 'Amazon has invested $4.2B in ML-based supply chain systems since 2020, creating a significant moat for large-scale logistics optimization.', source: 'McKinsey Digital Report 2024', confidence: 'high', citation_id: 'CIT-001' },
    { insight: 'Mid-market e-commerce companies (revenue $10M-$500M) are underserved by current AI supply chain tools, with only 12% adoption rate.', source: 'Gartner Supply Chain Report', confidence: 'high', citation_id: 'CIT-002' },
    { insight: 'Open-source ML frameworks like Prophet and NeuralProphet are enabling smaller companies to build custom demand forecasting solutions at 1/10th the cost.', source: 'IEEE Conference Proceedings', confidence: 'medium', citation_id: 'CIT-003' },
  ],
  technical_feasibility: [
    { insight: 'Transformer-based models outperform traditional ARIMA models by 40% in multi-SKU demand forecasting accuracy across tested datasets.', source: 'Journal of Operations Research', confidence: 'high', citation_id: 'CIT-004' },
    { insight: 'Real-time inventory optimization requires sub-100ms inference latency, achievable with edge computing deployments but not standard cloud architectures.', source: 'IEEE Conference Proceedings', confidence: 'medium', citation_id: 'CIT-003' },
    { insight: 'Data integration across ERP, WMS, and POS systems remains the primary technical challenge, with average integration timelines of 6-12 months.', source: 'Deloitte Digital Transformation Study', confidence: 'high', citation_id: 'CIT-005' },
  ],
  business_model_implications: [
    { insight: 'SaaS pricing at $5-15K/month per warehouse location is the sweet spot for mid-market e-commerce, based on competitor analysis and willingness-to-pay studies.', source: 'McKinsey Digital Report 2024', confidence: 'medium', citation_id: 'CIT-001' },
    { insight: 'Companies implementing AI supply chain tools report average ROI of 3-5x within 18 months, primarily from reduced stockouts and overstock situations.', source: 'Gartner Supply Chain Report', confidence: 'high', citation_id: 'CIT-002' },
    { insight: 'Vertical SaaS approach focusing on specific product categories (e.g., fashion, electronics) shows 2x higher retention rates than horizontal solutions.', source: 'Deloitte Digital Transformation Study', confidence: 'medium', citation_id: 'CIT-005' },
  ],
  comparative_analysis: {
    consensus: [
      { point: 'AI-driven demand forecasting significantly outperforms traditional statistical methods across all tested scenarios.', sources: ['McKinsey Digital Report 2024', 'Journal of Operations Research', 'IEEE Conference Proceedings'] },
      { point: 'Data quality and integration are the most critical success factors for AI supply chain implementations.', sources: ['Gartner Supply Chain Report', 'Deloitte Digital Transformation Study'] },
      { point: 'Mid-market e-commerce represents an underserved and high-growth segment for AI supply chain solutions.', sources: ['McKinsey Digital Report 2024', 'Gartner Supply Chain Report'] },
    ],
    contradictions: [
      { topic: 'Optimal Model Architecture', details: 'McKinsey recommends ensemble methods combining multiple ML models, while the IEEE paper argues for single transformer-based architectures as more maintainable and equally accurate.' },
      { topic: 'Build vs. Buy Decision', details: 'Gartner suggests most companies should buy SaaS solutions, while the Deloitte study finds that companies building custom solutions achieve 30% better results long-term.' },
    ],
    gaps: [
      { topic: 'Environmental Impact', description: 'None of the sources adequately address the environmental sustainability implications of AI-optimized supply chains.' },
      { topic: 'Small Business Segment', description: 'Research is lacking for businesses with revenue under $10M, which represent 80% of e-commerce companies.' },
    ],
  },
  top_actionable_insights: [
    { insight: 'Target mid-market e-commerce companies ($10M-$500M revenue) with a vertical SaaS supply chain optimization platform.', category: 'Business Strategy', rationale: 'Only 12% adoption rate in this segment with proven 3-5x ROI, representing a large addressable market.' },
    { insight: 'Build on transformer-based demand forecasting models using open-source frameworks to minimize R&D costs.', category: 'Technical Architecture', rationale: 'Transformers outperform by 40% and open-source tools reduce build costs by 90%.' },
    { insight: 'Prioritize fashion and electronics verticals for initial market entry.', category: 'Go-to-Market', rationale: 'Highest data complexity = highest value-add, and vertical focus drives 2x retention.' },
  ],
  citations: [
    { citation_id: 'CIT-001', apa_format: 'McKinsey & Company. (2024). The state of AI in supply chain management. McKinsey Digital.', ieee_format: '[1] McKinsey & Company, "The state of AI in supply chain management," McKinsey Digital, 2024.' },
    { citation_id: 'CIT-002', apa_format: 'Gartner, Inc. (2024). Supply chain technology adoption survey 2024. Gartner Research.', ieee_format: '[2] Gartner, Inc., "Supply chain technology adoption survey 2024," Gartner Research, 2024.' },
    { citation_id: 'CIT-003', apa_format: 'Zhang, L., & Patel, R. (2023). Transformer architectures for multi-variate demand forecasting. Proceedings of IEEE ICDM, 142-156.', ieee_format: '[3] L. Zhang and R. Patel, "Transformer architectures for multi-variate demand forecasting," in Proc. IEEE ICDM, 2023, pp. 142-156.' },
    { citation_id: 'CIT-004', apa_format: 'Chen, W., & Kumar, S. (2024). Comparative analysis of ML methods for retail demand prediction. Journal of Operations Research, 72(3), 445-462.', ieee_format: '[4] W. Chen and S. Kumar, "Comparative analysis of ML methods for retail demand prediction," J. Oper. Res., vol. 72, no. 3, pp. 445-462, 2024.' },
    { citation_id: 'CIT-005', apa_format: 'Deloitte. (2023). Digital transformation in supply chain: A comprehensive study. Deloitte Insights.', ieee_format: '[5] Deloitte, "Digital transformation in supply chain: A comprehensive study," Deloitte Insights, 2023.' },
  ],
  reference_list: [
    'McKinsey & Company. (2024). The state of AI in supply chain management. McKinsey Digital.',
    'Gartner, Inc. (2024). Supply chain technology adoption survey 2024. Gartner Research.',
    'Zhang, L., & Patel, R. (2023). Transformer architectures for multi-variate demand forecasting. Proceedings of IEEE ICDM, 142-156.',
    'Chen, W., & Kumar, S. (2024). Comparative analysis of ML methods for retail demand prediction. Journal of Operations Research, 72(3), 445-462.',
    'Deloitte. (2023). Digital transformation in supply chain: A comprehensive study. Deloitte Insights.',
  ],
  research_quality_assessment: 'Overall research quality is rated as **Strong**. Sources include two top-tier consulting firm reports (McKinsey, Gartner), one leading academic journal (Journal of Operations Research), one peer-reviewed conference paper (IEEE ICDM), and one comprehensive industry study (Deloitte). The recency of all sources (2023-2024) ensures relevance. Primary limitation: all sources focus on North American and European markets, with limited coverage of Asian e-commerce ecosystems.',
}

// --- Helper Functions ---
function renderMarkdown(text: string) {
  if (!text) return null
  return (
    <div className="space-y-2">
      {text.split('\n').map((line, i) => {
        if (line.startsWith('### '))
          return <h4 key={i} className="font-semibold text-sm mt-3 mb-1">{line.slice(4)}</h4>
        if (line.startsWith('## '))
          return <h3 key={i} className="font-semibold text-base mt-3 mb-1">{line.slice(3)}</h3>
        if (line.startsWith('# '))
          return <h2 key={i} className="font-bold text-lg mt-4 mb-2">{line.slice(2)}</h2>
        if (line.startsWith('- ') || line.startsWith('* '))
          return <li key={i} className="ml-4 list-disc text-sm">{formatInline(line.slice(2))}</li>
        if (/^\d+\.\s/.test(line))
          return <li key={i} className="ml-4 list-decimal text-sm">{formatInline(line.replace(/^\d+\.\s/, ''))}</li>
        if (!line.trim()) return <div key={i} className="h-1" />
        return <p key={i} className="text-sm">{formatInline(line)}</p>
      })}
    </div>
  )
}

function formatInline(text: string) {
  const parts = text.split(/\*\*(.*?)\*\*/g)
  if (parts.length === 1) return text
  return parts.map((part, i) =>
    i % 2 === 1 ? <strong key={i} className="font-semibold">{part}</strong> : part
  )
}

function getConfidenceBadgeClasses(confidence: string): string {
  const c = (confidence ?? '').toLowerCase()
  if (c === 'high') return 'bg-emerald-100 text-emerald-700 border-emerald-200'
  if (c === 'medium') return 'bg-amber-100 text-amber-700 border-amber-200'
  if (c === 'low') return 'bg-red-100 text-red-700 border-red-200'
  return 'bg-slate-100 text-slate-600 border-slate-200'
}

function getCategoryBadgeClasses(category: string): string {
  const c = (category ?? '').toLowerCase()
  if (c.includes('competitive') || c.includes('intel')) return 'bg-[hsl(12,76%,61%)]/10 text-[hsl(12,76%,61%)]'
  if (c.includes('technical') || c.includes('tech') || c.includes('architecture')) return 'bg-[hsl(173,58%,39%)]/10 text-[hsl(173,58%,39%)]'
  if (c.includes('business') || c.includes('strategy') || c.includes('market') || c.includes('go-to')) return 'bg-[hsl(43,74%,66%)]/10 text-[hsl(43,74%,66%)]'
  return 'bg-slate-100 text-slate-600'
}

function getCategoryIcon(category: string) {
  const c = (category ?? '').toLowerCase()
  if (c.includes('competitive') || c.includes('intel')) return <FiShield className="w-4 h-4" />
  if (c.includes('technical') || c.includes('tech') || c.includes('architecture')) return <FiLayers className="w-4 h-4" />
  if (c.includes('business') || c.includes('strategy') || c.includes('market') || c.includes('go-to')) return <FiBriefcase className="w-4 h-4" />
  return <FiAward className="w-4 h-4" />
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1048576) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / 1048576).toFixed(1)} MB`
}

function generateId(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 9)
}

function saveBrief(brief: SavedBrief) {
  try {
    const saved = JSON.parse(localStorage.getItem('researchlens_briefs') || '[]')
    saved.unshift(brief)
    localStorage.setItem('researchlens_briefs', JSON.stringify(saved))
  } catch {
    // localStorage not available
  }
}

function loadBriefs(): SavedBrief[] {
  if (typeof window === 'undefined') return []
  try {
    return JSON.parse(localStorage.getItem('researchlens_briefs') || '[]')
  } catch {
    return []
  }
}

function deleteBrief(id: string) {
  try {
    const saved = loadBriefs().filter(b => b.id !== id)
    localStorage.setItem('researchlens_briefs', JSON.stringify(saved))
  } catch {
    // localStorage not available
  }
}

// --- Glass Card wrapper ---
function GlassCard({ children, className = '', onClick }: { children: React.ReactNode; className?: string; onClick?: () => void }) {
  return (
    <div
      onClick={onClick}
      className={cn(
        'backdrop-blur-[16px] bg-white/75 border border-white/[0.18] shadow-md rounded-[0.875rem]',
        onClick ? 'cursor-pointer hover:shadow-lg transition-shadow duration-200' : '',
        className
      )}
    >
      {children}
    </div>
  )
}

// --- Inline Status ---
function StatusMessage({ message, type }: { message: string; type: StatusType }) {
  return (
    <div className={cn(
      'px-4 py-3 rounded-xl text-sm font-medium',
      type === 'success' ? 'bg-green-50 text-green-700 border border-green-200' :
      type === 'error' ? 'bg-red-50 text-red-700 border border-red-200' :
      'bg-blue-50 text-blue-700 border border-blue-200'
    )}>
      {message}
    </div>
  )
}

// --- Copy Button ---
function CopyButton({ text, label }: { text: string; label?: string }) {
  const [copied, setCopied] = useState(false)
  const handleCopy = async () => {
    await copyToClipboard(text)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }
  return (
    <Button variant="ghost" size="sm" onClick={handleCopy} className="h-7 px-2 text-xs gap-1">
      {copied ? <FiCheck className="w-3 h-3 text-green-600" /> : <FiCopy className="w-3 h-3" />}
      {label && <span>{copied ? 'Copied' : label}</span>}
    </Button>
  )
}

// --- Insight Card ---
function InsightCard({ item, badgeColor }: { item: InsightItem; badgeColor: string }) {
  return (
    <div className="p-4 bg-white/50 rounded-xl border border-slate-100 space-y-2">
      <p className="text-sm leading-relaxed text-slate-700">{item?.insight ?? ''}</p>
      <div className="flex items-center gap-2 flex-wrap">
        <Badge variant="outline" className={cn('text-[10px] font-medium border', getConfidenceBadgeClasses(item?.confidence ?? ''))}>
          {(item?.confidence ?? 'unknown').toUpperCase()}
        </Badge>
        <span className="text-xs text-slate-400">|</span>
        <span className="text-xs text-slate-500">{item?.source ?? 'Unknown source'}</span>
        {item?.citation_id && (
          <>
            <span className="text-xs text-slate-400">|</span>
            <span className="text-[10px] font-mono text-slate-400">[{item.citation_id}]</span>
          </>
        )}
      </div>
    </div>
  )
}

// --- Loading Skeleton for Results ---
function ResultsSkeleton() {
  return (
    <div className="space-y-6 p-6">
      <Skeleton className="h-8 w-2/3" />
      <Skeleton className="h-4 w-1/3" />
      <div className="space-y-3">
        <Skeleton className="h-24 w-full rounded-xl" />
        <Skeleton className="h-24 w-full rounded-xl" />
      </div>
      <Skeleton className="h-6 w-1/2" />
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Skeleton className="h-32 rounded-xl" />
        <Skeleton className="h-32 rounded-xl" />
        <Skeleton className="h-32 rounded-xl" />
        <Skeleton className="h-32 rounded-xl" />
      </div>
      <Skeleton className="h-6 w-1/3" />
      <div className="space-y-2">
        <Skeleton className="h-16 w-full rounded-xl" />
        <Skeleton className="h-16 w-full rounded-xl" />
        <Skeleton className="h-16 w-full rounded-xl" />
      </div>
    </div>
  )
}

// --- Section Nav for Results ---
function SectionNav({ activeSection, onSelect }: { activeSection: string; onSelect: (s: string) => void }) {
  const sections = [
    { id: 'summary', label: 'Summary' },
    { id: 'actionable', label: 'Key Insights' },
    { id: 'competitive', label: 'Competitive Intel' },
    { id: 'technical', label: 'Technical' },
    { id: 'business', label: 'Business Model' },
    { id: 'comparative', label: 'Comparative' },
    { id: 'references', label: 'References' },
    { id: 'quality', label: 'Quality' },
  ]
  return (
    <nav className="space-y-1">
      {sections.map(s => (
        <button
          key={s.id}
          onClick={() => onSelect(s.id)}
          className={cn(
            'w-full text-left px-3 py-2 text-sm rounded-lg transition-colors',
            activeSection === s.id
              ? 'bg-slate-800 text-white font-medium'
              : 'text-slate-500 hover:text-slate-700 hover:bg-slate-100'
          )}
        >
          {s.label}
        </button>
      ))}
    </nav>
  )
}

// --- ErrorBoundary ---
class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; error: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props)
    this.state = { hasError: false, error: '' }
  }
  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error: error.message }
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-[hsl(210,20%,97%)] via-[hsl(220,25%,95%)] to-[hsl(230,15%,97%)]">
          <div className="text-center p-8 max-w-md">
            <h2 className="text-xl font-semibold mb-2 text-slate-800">Something went wrong</h2>
            <p className="text-slate-500 mb-4 text-sm">{this.state.error}</p>
            <button
              onClick={() => this.setState({ hasError: false, error: '' })}
              className="px-4 py-2 bg-slate-800 text-white rounded-lg text-sm hover:bg-slate-700 transition-colors"
            >
              Try again
            </button>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}

// ======== MAIN PAGE ========
export default function Page() {
  // --- Navigation state ---
  const [activeScreen, setActiveScreen] = useState<ScreenType>('dashboard')
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const [sampleDataOn, setSampleDataOn] = useState(false)

  // --- Upload state ---
  const [files, setFiles] = useState<File[]>([])
  const [topic, setTopic] = useState('')
  const [isDragging, setIsDragging] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  // --- Processing state ---
  const [isProcessing, setIsProcessing] = useState(false)
  const [processingProgress, setProcessingProgress] = useState(0)
  const [processingStep, setProcessingStep] = useState('')
  const [activeAgentId, setActiveAgentId] = useState<string | null>(null)

  // --- Results state ---
  const [currentResult, setCurrentResult] = useState<ResearchBriefResponse | null>(null)
  const [currentProcessingTime, setCurrentProcessingTime] = useState(0)
  const [activeSection, setActiveSection] = useState('summary')

  // --- Library state ---
  const [savedBriefs, setSavedBriefs] = useState<SavedBrief[]>([])
  const [librarySearch, setLibrarySearch] = useState('')

  // --- Status ---
  const [statusMessage, setStatusMessage] = useState('')
  const [statusType, setStatusType] = useState<StatusType>('info')

  // --- Collapsible states for insight sections ---
  const [ciOpen, setCiOpen] = useState(true)
  const [tfOpen, setTfOpen] = useState(false)
  const [bmiOpen, setBmiOpen] = useState(false)

  // --- Citation format ---
  const [citationFormat, setCitationFormat] = useState<'apa' | 'ieee'>('apa')

  // --- Refs for scrolling ---
  const sectionRefs = useRef<Record<string, HTMLDivElement | null>>({})

  // Load saved briefs on mount
  useEffect(() => {
    setSavedBriefs(loadBriefs())
  }, [])

  // Scroll to section
  const scrollToSection = useCallback((sectionId: string) => {
    setActiveSection(sectionId)
    const el = sectionRefs.current[sectionId]
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
  }, [])

  // Show status with auto-clear
  const showStatus = useCallback((msg: string, type: StatusType) => {
    setStatusMessage(msg)
    setStatusType(type)
    if (type !== 'error') {
      setTimeout(() => setStatusMessage(''), 4000)
    }
  }, [])

  // --- File handling ---
  const handleFileSelect = useCallback((selectedFiles: FileList | null) => {
    if (!selectedFiles) return
    const newFiles = Array.from(selectedFiles).filter(f => {
      const ext = f.name.toLowerCase()
      return ext.endsWith('.pdf') || ext.endsWith('.docx') || ext.endsWith('.txt')
    })
    if (newFiles.length === 0) {
      showStatus('Please upload PDF, DOCX, or TXT files only.', 'error')
      return
    }
    setFiles(prev => [...prev, ...newFiles])
    setStatusMessage('')
  }, [showStatus])

  const removeFile = useCallback((index: number) => {
    setFiles(prev => prev.filter((_, i) => i !== index))
  }, [])

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    setIsDragging(true)
  }, [])

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    setIsDragging(false)
  }, [])

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    setIsDragging(false)
    handleFileSelect(e.dataTransfer.files)
  }, [handleFileSelect])

  // --- Analyze ---
  const handleAnalyze = useCallback(async () => {
    if (files.length === 0) return

    setIsProcessing(true)
    setProcessingProgress(0)
    setProcessingStep('Uploading files...')
    setActiveAgentId(MANAGER_AGENT_ID)
    setStatusMessage('')
    const startTime = Date.now()

    try {
      // Step 1: Upload files to get asset_ids
      setProcessingProgress(10)
      setProcessingStep('Uploading documents for analysis...')
      const uploadResult = await uploadFiles(files)
      const assetIds = uploadResult?.success ? (uploadResult?.asset_ids ?? []) : []

      // Step 2: Upload to KB
      setProcessingProgress(30)
      setProcessingStep('Training knowledge base...')
      for (const file of files) {
        try {
          await uploadAndTrainDocument(RAG_ID, file)
        } catch {
          // Continue if KB upload fails for a file
        }
      }

      // Step 3: Call manager agent
      setProcessingProgress(50)
      setProcessingStep('Research Orchestrator analyzing documents...')
      const topicStr = topic.trim() || 'the uploaded research documents'
      const message = `Analyze the following research documents on the topic: "${topicStr}". Extract competitive intelligence, technical feasibility, and business model implications. Provide comparative analysis across all sources, identify consensus points, contradictions, and research gaps. Generate proper APA and IEEE citations for all sources. Provide top actionable insights and a research quality assessment.`

      const result = await callAIAgent(message, MANAGER_AGENT_ID, { assets: assetIds })

      setProcessingProgress(90)
      setProcessingStep('Processing results...')

      if (result?.success) {
        const rawResult = result?.response?.result
        let parsed: ResearchBriefResponse

        if (rawResult && typeof rawResult === 'object' && 'research_topic' in rawResult) {
          parsed = rawResult as ResearchBriefResponse
        } else {
          parsed = parseLLMJson(rawResult || result?.response)
        }

        const elapsed = Math.round((Date.now() - startTime) / 1000)
        setCurrentResult(parsed)
        setCurrentProcessingTime(elapsed)
        setProcessingProgress(100)

        // Auto-save to library
        const brief: SavedBrief = {
          id: generateId(),
          topic: parsed?.research_topic ?? topicStr,
          date: new Date().toISOString(),
          sourcesCount: parsed?.sources_analyzed ?? files.length,
          processingTime: elapsed,
          data: parsed,
        }
        saveBrief(brief)
        setSavedBriefs(loadBriefs())

        setActiveScreen('results')
        setCiOpen(true)
        setTfOpen(false)
        setBmiOpen(false)
        setActiveSection('summary')
        showStatus('Research analysis complete! Brief saved to library.', 'success')
      } else {
        showStatus(result?.error ?? 'Analysis failed. Please try again.', 'error')
      }
    } catch (err: any) {
      showStatus(err?.message ?? 'An unexpected error occurred.', 'error')
    } finally {
      setIsProcessing(false)
      setProcessingProgress(0)
      setProcessingStep('')
      setActiveAgentId(null)
    }
  }, [files, topic, showStatus])

  // --- Open saved brief ---
  const openBrief = useCallback((brief: SavedBrief) => {
    setCurrentResult(brief.data)
    setCurrentProcessingTime(brief.processingTime)
    setActiveScreen('results')
    setCiOpen(true)
    setTfOpen(false)
    setBmiOpen(false)
    setActiveSection('summary')
  }, [])

  // --- Delete saved brief ---
  const handleDeleteBrief = useCallback((id: string) => {
    deleteBrief(id)
    setSavedBriefs(loadBriefs())
    showStatus('Brief removed from library.', 'info')
  }, [showStatus])

  // --- Copy all references ---
  const handleCopyAllRefs = useCallback(async () => {
    const data = sampleDataOn ? SAMPLE_BRIEF : currentResult
    if (!data) return
    const citations = Array.isArray(data?.citations) ? data.citations : []
    const text = citations.map(c => citationFormat === 'apa' ? (c?.apa_format ?? '') : (c?.ieee_format ?? '')).join('\n\n')
    await copyToClipboard(text)
    showStatus('All references copied to clipboard!', 'success')
  }, [currentResult, sampleDataOn, citationFormat, showStatus])

  // --- Copy executive summary ---
  const handleCopySummary = useCallback(async () => {
    const data = sampleDataOn ? SAMPLE_BRIEF : currentResult
    if (!data?.executive_summary) return
    await copyToClipboard(data.executive_summary)
    showStatus('Executive summary copied to clipboard!', 'success')
  }, [currentResult, sampleDataOn, showStatus])

  // --- Save current to library ---
  const handleSaveToLibrary = useCallback(() => {
    const data = sampleDataOn ? SAMPLE_BRIEF : currentResult
    if (!data) return
    const brief: SavedBrief = {
      id: generateId(),
      topic: data?.research_topic ?? 'Untitled Research',
      date: new Date().toISOString(),
      sourcesCount: data?.sources_analyzed ?? 0,
      processingTime: currentProcessingTime,
      data: data,
    }
    saveBrief(brief)
    setSavedBriefs(loadBriefs())
    showStatus('Brief saved to library!', 'success')
  }, [currentResult, sampleDataOn, currentProcessingTime, showStatus])

  // --- Filtered library ---
  const filteredBriefs = useMemo(() => {
    if (!librarySearch.trim()) return savedBriefs
    const q = librarySearch.toLowerCase()
    return savedBriefs.filter(b =>
      (b?.topic ?? '').toLowerCase().includes(q)
    )
  }, [savedBriefs, librarySearch])

  // --- Stats ---
  const totalDocs = useMemo(() => savedBriefs.reduce((sum, b) => sum + (b?.sourcesCount ?? 0), 0), [savedBriefs])
  const totalTopics = useMemo(() => savedBriefs.length, [savedBriefs])
  const totalInsights = useMemo(() => savedBriefs.reduce((sum, b) => {
    const ci = Array.isArray(b?.data?.competitive_intelligence) ? b.data.competitive_intelligence.length : 0
    const tf = Array.isArray(b?.data?.technical_feasibility) ? b.data.technical_feasibility.length : 0
    const bmi = Array.isArray(b?.data?.business_model_implications) ? b.data.business_model_implications.length : 0
    return sum + ci + tf + bmi
  }, 0), [savedBriefs])

  // Determine which data to show in results
  const displayData = sampleDataOn ? SAMPLE_BRIEF : currentResult

  // Safe arrays from displayData
  const ciInsights = Array.isArray(displayData?.competitive_intelligence) ? displayData.competitive_intelligence : []
  const tfInsights = Array.isArray(displayData?.technical_feasibility) ? displayData.technical_feasibility : []
  const bmiInsights = Array.isArray(displayData?.business_model_implications) ? displayData.business_model_implications : []
  const topInsights = Array.isArray(displayData?.top_actionable_insights) ? displayData.top_actionable_insights : []
  const citations = Array.isArray(displayData?.citations) ? displayData.citations : []
  const referenceList = Array.isArray(displayData?.reference_list) ? displayData.reference_list : []
  const consensus = Array.isArray(displayData?.comparative_analysis?.consensus) ? displayData.comparative_analysis.consensus : []
  const contradictions = Array.isArray(displayData?.comparative_analysis?.contradictions) ? displayData.comparative_analysis.contradictions : []
  const gaps = Array.isArray(displayData?.comparative_analysis?.gaps) ? displayData.comparative_analysis.gaps : []

  return (
    <ErrorBoundary>
      <TooltipProvider>
        <div className="min-h-screen bg-gradient-to-br from-[hsl(210,20%,97%)] via-[hsl(220,25%,95%)] to-[hsl(230,15%,97%)] flex">
          {/* ====== SIDEBAR ====== */}
          <aside className={cn(
            'flex flex-col border-r border-slate-200/60 bg-white/60 backdrop-blur-[16px] transition-all duration-300 shrink-0',
            sidebarCollapsed ? 'w-16' : 'w-56'
          )}>
            {/* Logo */}
            <div className="flex items-center gap-2.5 px-4 py-5 border-b border-slate-200/40">
              <div className="w-8 h-8 rounded-lg bg-slate-800 flex items-center justify-center shrink-0">
                <FiSearch className="w-4 h-4 text-white" />
              </div>
              {!sidebarCollapsed && (
                <span className="font-serif font-semibold text-lg tracking-tight text-slate-800">ResearchLens</span>
              )}
            </div>

            {/* Nav */}
            <nav className="flex-1 px-3 py-4 space-y-1">
              <button
                onClick={() => setActiveScreen('dashboard')}
                className={cn(
                  'w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors',
                  activeScreen === 'dashboard'
                    ? 'bg-slate-800 text-white'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-800'
                )}
              >
                <FiHome className="w-4 h-4 shrink-0" />
                {!sidebarCollapsed && <span>Dashboard</span>}
              </button>
              <button
                onClick={() => setActiveScreen('library')}
                className={cn(
                  'w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors',
                  activeScreen === 'library'
                    ? 'bg-slate-800 text-white'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-800'
                )}
              >
                <FiBookOpen className="w-4 h-4 shrink-0" />
                {!sidebarCollapsed && <span>Research Library</span>}
              </button>
            </nav>

            {/* Agent Status */}
            {!sidebarCollapsed && (
              <div className="px-3 pb-3">
                <GlassCard className="p-3">
                  <p className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold mb-2">Agents</p>
                  <div className="space-y-1.5">
                    {AGENTS.map(a => (
                      <div key={a.id} className="flex items-center gap-2">
                        <div className={cn(
                          'w-1.5 h-1.5 rounded-full shrink-0',
                          activeAgentId === a.id ? 'bg-green-400 animate-pulse' : 'bg-slate-300'
                        )} />
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <span className="text-[11px] text-slate-500 truncate">{a.name}</span>
                          </TooltipTrigger>
                          <TooltipContent side="right">
                            <p className="text-xs">{a.role}</p>
                          </TooltipContent>
                        </Tooltip>
                      </div>
                    ))}
                  </div>
                </GlassCard>
              </div>
            )}

            {/* Collapse button */}
            <div className="px-3 pb-4">
              <button
                onClick={() => setSidebarCollapsed(prev => !prev)}
                className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl text-xs text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors"
              >
                {sidebarCollapsed ? <FiChevronsRight className="w-4 h-4" /> : <FiChevronsLeft className="w-4 h-4" />}
                {!sidebarCollapsed && <span>Collapse</span>}
              </button>
            </div>
          </aside>

          {/* ====== MAIN CONTENT ====== */}
          <main className="flex-1 overflow-hidden">
            {/* Top Bar */}
            <header className="flex items-center justify-between px-6 py-3 border-b border-slate-200/40 bg-white/40 backdrop-blur-sm">
              <div className="flex items-center gap-3">
                {activeScreen === 'results' && (
                  <Button variant="ghost" size="sm" onClick={() => setActiveScreen('dashboard')} className="gap-1.5 text-slate-600">
                    <FiArrowLeft className="w-4 h-4" />
                    Back
                  </Button>
                )}
                <h1 className="font-serif font-semibold text-lg tracking-tight text-slate-800">
                  {activeScreen === 'dashboard' ? 'Dashboard' : activeScreen === 'results' ? 'Research Results' : 'Research Library'}
                </h1>
              </div>
              <div className="flex items-center gap-3">
                <Label htmlFor="sample-toggle" className="text-xs text-slate-500 cursor-pointer">Sample Data</Label>
                <Switch
                  id="sample-toggle"
                  checked={sampleDataOn}
                  onCheckedChange={(checked) => {
                    setSampleDataOn(checked)
                    if (checked && activeScreen === 'dashboard') {
                      setCurrentResult(SAMPLE_BRIEF)
                    }
                  }}
                />
              </div>
            </header>

            {/* Status Message */}
            {statusMessage && (
              <div className="px-6 pt-3">
                <StatusMessage message={statusMessage} type={statusType} />
              </div>
            )}

            {/* Processing Overlay */}
            {isProcessing && (
              <div className="px-6 pt-4">
                <GlassCard className="p-5">
                  <div className="flex items-center gap-3 mb-3">
                    <FiLoader className="w-5 h-5 text-slate-600 animate-spin" />
                    <span className="text-sm font-medium text-slate-700">{processingStep}</span>
                  </div>
                  <Progress value={processingProgress} className="h-2" />
                  <p className="text-xs text-slate-400 mt-2">This may take 1-3 minutes depending on document size...</p>
                </GlassCard>
              </div>
            )}

            <ScrollArea className="h-[calc(100vh-57px)]">
              <div className="p-6">
                {/* ====== DASHBOARD SCREEN ====== */}
                {activeScreen === 'dashboard' && (
                  <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
                    {/* Left Column - 3/5 */}
                    <div className="lg:col-span-3 space-y-6">
                      {/* Upload Dropzone */}
                      <GlassCard className="p-6">
                        <h2 className="font-serif font-semibold text-base tracking-tight text-slate-800 mb-4 flex items-center gap-2">
                          <FiUploadCloud className="w-5 h-5 text-slate-500" />
                          Upload Research Documents
                        </h2>

                        <div
                          onDragOver={handleDragOver}
                          onDragLeave={handleDragLeave}
                          onDrop={handleDrop}
                          onClick={() => fileInputRef.current?.click()}
                          className={cn(
                            'border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition-all duration-200',
                            isDragging
                              ? 'border-slate-400 bg-slate-50'
                              : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50/50'
                          )}
                        >
                          <FiUploadCloud className="w-10 h-10 text-slate-300 mx-auto mb-3" />
                          <p className="text-sm font-medium text-slate-600 mb-1">
                            Drag and drop files here, or click to browse
                          </p>
                          <p className="text-xs text-slate-400">Supports PDF, DOCX, and TXT files</p>
                          <input
                            ref={fileInputRef}
                            type="file"
                            multiple
                            accept=".pdf,.docx,.txt"
                            className="hidden"
                            onChange={(e) => handleFileSelect(e.target.files)}
                          />
                        </div>

                        {/* File List */}
                        {files.length > 0 && (
                          <div className="mt-4 space-y-2">
                            {files.map((file, index) => (
                              <div key={`${file.name}-${index}`} className="flex items-center gap-3 p-3 bg-white/60 rounded-xl border border-slate-100">
                                <FiFile className="w-4 h-4 text-slate-400 shrink-0" />
                                <div className="flex-1 min-w-0">
                                  <p className="text-sm font-medium text-slate-700 truncate">{file.name}</p>
                                  <p className="text-xs text-slate-400">{formatFileSize(file.size)}</p>
                                </div>
                                <button
                                  onClick={(e) => { e.stopPropagation(); removeFile(index) }}
                                  className="p-1 rounded-md hover:bg-red-50 text-slate-400 hover:text-red-500 transition-colors"
                                >
                                  <FiX className="w-4 h-4" />
                                </button>
                              </div>
                            ))}
                          </div>
                        )}

                        {/* Topic Input */}
                        <div className="mt-4">
                          <Label htmlFor="topic-input" className="text-xs font-medium text-slate-500 mb-1.5 block">
                            Research Topic (optional)
                          </Label>
                          <Input
                            id="topic-input"
                            placeholder="e.g., AI in healthcare, renewable energy market trends..."
                            value={topic}
                            onChange={(e) => setTopic(e.target.value)}
                            className="bg-white/70 border-slate-200"
                          />
                        </div>

                        {/* Analyze Button */}
                        <Button
                          onClick={handleAnalyze}
                          disabled={files.length === 0 || isProcessing}
                          className="mt-4 w-full bg-slate-800 hover:bg-slate-700 text-white h-11 text-sm font-medium gap-2"
                        >
                          {isProcessing ? (
                            <>
                              <FiLoader className="w-4 h-4 animate-spin" />
                              Analyzing...
                            </>
                          ) : (
                            <>
                              <FiBarChart2 className="w-4 h-4" />
                              Analyze Research
                            </>
                          )}
                        </Button>
                      </GlassCard>

                      {/* Recent Briefs */}
                      <GlassCard className="p-6">
                        <h2 className="font-serif font-semibold text-base tracking-tight text-slate-800 mb-4 flex items-center gap-2">
                          <FiClock className="w-5 h-5 text-slate-500" />
                          Recent Briefs
                        </h2>
                        {savedBriefs.length === 0 && !sampleDataOn ? (
                          <div className="text-center py-8">
                            <FiFileText className="w-10 h-10 text-slate-200 mx-auto mb-3" />
                            <p className="text-sm text-slate-400">No research briefs yet.</p>
                            <p className="text-xs text-slate-300 mt-1">Upload documents above to get started.</p>
                          </div>
                        ) : (
                          <div className="space-y-3">
                            {(sampleDataOn && savedBriefs.length === 0 ? [{
                              id: 'sample-1',
                              topic: SAMPLE_BRIEF.research_topic,
                              date: new Date().toISOString(),
                              sourcesCount: SAMPLE_BRIEF.sources_analyzed,
                              processingTime: 47,
                              data: SAMPLE_BRIEF,
                            }] : savedBriefs.slice(0, 5)).map(brief => (
                              <div
                                key={brief.id}
                                onClick={() => openBrief(brief)}
                                className="flex items-center gap-4 p-4 bg-white/50 rounded-xl border border-slate-100 cursor-pointer hover:bg-white/80 hover:shadow-sm transition-all group"
                              >
                                <div className="w-10 h-10 rounded-lg bg-slate-100 flex items-center justify-center shrink-0">
                                  <FiFileText className="w-5 h-5 text-slate-400" />
                                </div>
                                <div className="flex-1 min-w-0">
                                  <p className="text-sm font-medium text-slate-700 truncate">{brief?.topic ?? 'Untitled'}</p>
                                  <div className="flex items-center gap-2 mt-1">
                                    <span className="text-xs text-slate-400">
                                      {brief?.date ? new Date(brief.date).toLocaleDateString() : ''}
                                    </span>
                                    <span className="text-xs text-slate-300">|</span>
                                    <span className="text-xs text-slate-400">{brief?.sourcesCount ?? 0} sources</span>
                                  </div>
                                </div>
                                <div className="flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                                  <Button variant="ghost" size="sm" className="h-7 w-7 p-0" onClick={(e) => { e.stopPropagation(); handleDeleteBrief(brief.id) }}>
                                    <FiTrash2 className="w-3.5 h-3.5 text-slate-400" />
                                  </Button>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </GlassCard>
                    </div>

                    {/* Right Column - 2/5 */}
                    <div className="lg:col-span-2 space-y-4">
                      {/* Quick Stats */}
                      <GlassCard className="p-5">
                        <div className="flex items-center gap-2 mb-4">
                          <FiBarChart2 className="w-4 h-4 text-slate-500" />
                          <h3 className="font-serif font-semibold text-sm tracking-tight text-slate-800">Quick Stats</h3>
                        </div>
                        <div className="space-y-3">
                          <div className="flex items-center gap-3 p-3 bg-white/50 rounded-xl border border-slate-100">
                            <div className="w-9 h-9 rounded-lg bg-blue-50 flex items-center justify-center">
                              <FiFile className="w-4 h-4 text-blue-500" />
                            </div>
                            <div>
                              <p className="text-xl font-semibold text-slate-800">{sampleDataOn ? Math.max(totalDocs, 5) : totalDocs}</p>
                              <p className="text-xs text-slate-400">Documents Processed</p>
                            </div>
                          </div>
                          <div className="flex items-center gap-3 p-3 bg-white/50 rounded-xl border border-slate-100">
                            <div className="w-9 h-9 rounded-lg bg-purple-50 flex items-center justify-center">
                              <FiLayers className="w-4 h-4 text-purple-500" />
                            </div>
                            <div>
                              <p className="text-xl font-semibold text-slate-800">{sampleDataOn ? Math.max(totalTopics, 1) : totalTopics}</p>
                              <p className="text-xs text-slate-400">Topics Explored</p>
                            </div>
                          </div>
                          <div className="flex items-center gap-3 p-3 bg-white/50 rounded-xl border border-slate-100">
                            <div className="w-9 h-9 rounded-lg bg-amber-50 flex items-center justify-center">
                              <FiTrendingUp className="w-4 h-4 text-amber-500" />
                            </div>
                            <div>
                              <p className="text-xl font-semibold text-slate-800">{sampleDataOn ? Math.max(totalInsights, 9) : totalInsights}</p>
                              <p className="text-xs text-slate-400">Insights Extracted</p>
                            </div>
                          </div>
                        </div>
                      </GlassCard>

                      {/* How it works */}
                      <GlassCard className="p-5">
                        <h3 className="font-serif font-semibold text-sm tracking-tight text-slate-800 mb-3">How It Works</h3>
                        <div className="space-y-3">
                          {[
                            { step: '1', title: 'Upload Documents', desc: 'Drop your PDF, DOCX, or TXT research files' },
                            { step: '2', title: 'AI Analysis', desc: '3 specialized agents extract insights, synthesize findings, and generate citations' },
                            { step: '3', title: 'Research Brief', desc: 'Get a comprehensive brief with actionable insights, comparisons, and proper references' },
                          ].map(item => (
                            <div key={item.step} className="flex items-start gap-3">
                              <div className="w-6 h-6 rounded-full bg-slate-800 text-white text-xs font-semibold flex items-center justify-center shrink-0 mt-0.5">
                                {item.step}
                              </div>
                              <div>
                                <p className="text-sm font-medium text-slate-700">{item.title}</p>
                                <p className="text-xs text-slate-400 leading-relaxed">{item.desc}</p>
                              </div>
                            </div>
                          ))}
                        </div>
                      </GlassCard>
                    </div>
                  </div>
                )}

                {/* ====== RESULTS SCREEN ====== */}
                {activeScreen === 'results' && (
                  <div>
                    {!displayData && !isProcessing ? (
                      <div className="text-center py-20">
                        <FiFileText className="w-12 h-12 text-slate-200 mx-auto mb-4" />
                        <p className="text-slate-400 text-sm">No results to display. Upload documents on the Dashboard to begin.</p>
                        <Button variant="outline" size="sm" className="mt-4" onClick={() => setActiveScreen('dashboard')}>
                          Go to Dashboard
                        </Button>
                      </div>
                    ) : isProcessing ? (
                      <ResultsSkeleton />
                    ) : displayData ? (
                      <div className="grid grid-cols-1 xl:grid-cols-6 gap-6">
                        {/* Main Content - 5/6 */}
                        <div className="xl:col-span-5 space-y-6">
                          {/* Summary Header */}
                          <div ref={(el) => { sectionRefs.current['summary'] = el }}>
                            <GlassCard className="p-6">
                              <div className="flex items-start justify-between gap-4 mb-4">
                                <div>
                                  <h2 className="font-serif font-semibold text-xl tracking-tight text-slate-800">
                                    {displayData?.research_topic ?? 'Research Brief'}
                                  </h2>
                                  <div className="flex items-center gap-3 mt-2 flex-wrap">
                                    <Badge variant="outline" className="text-xs gap-1">
                                      <FiFile className="w-3 h-3" />
                                      {displayData?.sources_analyzed ?? 0} sources
                                    </Badge>
                                    {currentProcessingTime > 0 && (
                                      <Badge variant="outline" className="text-xs gap-1">
                                        <FiClock className="w-3 h-3" />
                                        {currentProcessingTime}s
                                      </Badge>
                                    )}
                                  </div>
                                </div>
                                <div className="flex items-center gap-2 shrink-0">
                                  <Button variant="outline" size="sm" className="gap-1.5 text-xs h-8" onClick={handleCopySummary}>
                                    <FiCopy className="w-3 h-3" />
                                    Copy Summary
                                  </Button>
                                  <Button variant="outline" size="sm" className="gap-1.5 text-xs h-8" onClick={handleSaveToLibrary}>
                                    <FiSave className="w-3 h-3" />
                                    Save
                                  </Button>
                                </div>
                              </div>
                              <Separator className="mb-4" />
                              <div className="prose prose-sm max-w-none">
                                <h4 className="text-xs uppercase tracking-wider text-slate-400 font-semibold mb-2">Executive Summary</h4>
                                <div className="text-sm leading-relaxed text-slate-600">
                                  {renderMarkdown(displayData?.executive_summary ?? '')}
                                </div>
                              </div>
                            </GlassCard>
                          </div>

                          {/* Top Actionable Insights */}
                          <div ref={(el) => { sectionRefs.current['actionable'] = el }}>
                            <GlassCard className="p-6">
                              <h3 className="font-serif font-semibold text-base tracking-tight text-slate-800 mb-4 flex items-center gap-2">
                                <FiAward className="w-5 h-5 text-amber-500" />
                                Top Actionable Insights
                              </h3>
                              {topInsights.length === 0 ? (
                                <p className="text-sm text-slate-400">No actionable insights available.</p>
                              ) : (
                                <div className="space-y-3">
                                  {topInsights.map((item, idx) => (
                                    <div key={idx} className="p-4 bg-gradient-to-r from-slate-50 to-white rounded-xl border border-slate-100">
                                      <div className="flex items-start gap-3">
                                        <div className="mt-0.5">{getCategoryIcon(item?.category ?? '')}</div>
                                        <div className="flex-1">
                                          <div className="flex items-center gap-2 mb-1">
                                            <Badge className={cn('text-[10px] font-medium', getCategoryBadgeClasses(item?.category ?? ''))}>
                                              {item?.category ?? 'General'}
                                            </Badge>
                                          </div>
                                          <p className="text-sm font-medium text-slate-700 leading-relaxed">{item?.insight ?? ''}</p>
                                          <p className="text-xs text-slate-400 mt-1.5 leading-relaxed">{item?.rationale ?? ''}</p>
                                        </div>
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              )}
                            </GlassCard>
                          </div>

                          {/* Competitive Intelligence */}
                          <div ref={(el) => { sectionRefs.current['competitive'] = el }}>
                            <Collapsible open={ciOpen} onOpenChange={setCiOpen}>
                              <GlassCard className="overflow-hidden">
                                <CollapsibleTrigger asChild>
                                  <button className="w-full flex items-center justify-between p-5 hover:bg-white/30 transition-colors">
                                    <div className="flex items-center gap-3">
                                      <div className="w-8 h-8 rounded-lg bg-[hsl(12,76%,61%)]/10 flex items-center justify-center">
                                        <FiShield className="w-4 h-4 text-[hsl(12,76%,61%)]" />
                                      </div>
                                      <div className="text-left">
                                        <h3 className="font-serif font-semibold text-sm tracking-tight text-slate-800">Competitive Intelligence</h3>
                                        <p className="text-xs text-slate-400">{ciInsights.length} insights</p>
                                      </div>
                                    </div>
                                    {ciOpen ? <FiChevronUp className="w-4 h-4 text-slate-400" /> : <FiChevronDown className="w-4 h-4 text-slate-400" />}
                                  </button>
                                </CollapsibleTrigger>
                                <CollapsibleContent>
                                  <div className="px-5 pb-5 space-y-3">
                                    {ciInsights.length === 0 ? (
                                      <p className="text-sm text-slate-400">No competitive intelligence insights.</p>
                                    ) : (
                                      ciInsights.map((item, idx) => (
                                        <InsightCard key={idx} item={item} badgeColor="hsl(12,76%,61%)" />
                                      ))
                                    )}
                                  </div>
                                </CollapsibleContent>
                              </GlassCard>
                            </Collapsible>
                          </div>

                          {/* Technical Feasibility */}
                          <div ref={(el) => { sectionRefs.current['technical'] = el }}>
                            <Collapsible open={tfOpen} onOpenChange={setTfOpen}>
                              <GlassCard className="overflow-hidden">
                                <CollapsibleTrigger asChild>
                                  <button className="w-full flex items-center justify-between p-5 hover:bg-white/30 transition-colors">
                                    <div className="flex items-center gap-3">
                                      <div className="w-8 h-8 rounded-lg bg-[hsl(173,58%,39%)]/10 flex items-center justify-center">
                                        <FiLayers className="w-4 h-4 text-[hsl(173,58%,39%)]" />
                                      </div>
                                      <div className="text-left">
                                        <h3 className="font-serif font-semibold text-sm tracking-tight text-slate-800">Technical Feasibility</h3>
                                        <p className="text-xs text-slate-400">{tfInsights.length} insights</p>
                                      </div>
                                    </div>
                                    {tfOpen ? <FiChevronUp className="w-4 h-4 text-slate-400" /> : <FiChevronDown className="w-4 h-4 text-slate-400" />}
                                  </button>
                                </CollapsibleTrigger>
                                <CollapsibleContent>
                                  <div className="px-5 pb-5 space-y-3">
                                    {tfInsights.length === 0 ? (
                                      <p className="text-sm text-slate-400">No technical feasibility insights.</p>
                                    ) : (
                                      tfInsights.map((item, idx) => (
                                        <InsightCard key={idx} item={item} badgeColor="hsl(173,58%,39%)" />
                                      ))
                                    )}
                                  </div>
                                </CollapsibleContent>
                              </GlassCard>
                            </Collapsible>
                          </div>

                          {/* Business Model Implications */}
                          <div ref={(el) => { sectionRefs.current['business'] = el }}>
                            <Collapsible open={bmiOpen} onOpenChange={setBmiOpen}>
                              <GlassCard className="overflow-hidden">
                                <CollapsibleTrigger asChild>
                                  <button className="w-full flex items-center justify-between p-5 hover:bg-white/30 transition-colors">
                                    <div className="flex items-center gap-3">
                                      <div className="w-8 h-8 rounded-lg bg-[hsl(43,74%,66%)]/10 flex items-center justify-center">
                                        <FiBriefcase className="w-4 h-4 text-[hsl(43,74%,66%)]" />
                                      </div>
                                      <div className="text-left">
                                        <h3 className="font-serif font-semibold text-sm tracking-tight text-slate-800">Business Model Implications</h3>
                                        <p className="text-xs text-slate-400">{bmiInsights.length} insights</p>
                                      </div>
                                    </div>
                                    {bmiOpen ? <FiChevronUp className="w-4 h-4 text-slate-400" /> : <FiChevronDown className="w-4 h-4 text-slate-400" />}
                                  </button>
                                </CollapsibleTrigger>
                                <CollapsibleContent>
                                  <div className="px-5 pb-5 space-y-3">
                                    {bmiInsights.length === 0 ? (
                                      <p className="text-sm text-slate-400">No business model insights.</p>
                                    ) : (
                                      bmiInsights.map((item, idx) => (
                                        <InsightCard key={idx} item={item} badgeColor="hsl(43,74%,66%)" />
                                      ))
                                    )}
                                  </div>
                                </CollapsibleContent>
                              </GlassCard>
                            </Collapsible>
                          </div>

                          {/* Comparative Analysis */}
                          <div ref={(el) => { sectionRefs.current['comparative'] = el }}>
                            <GlassCard className="p-6">
                              <h3 className="font-serif font-semibold text-base tracking-tight text-slate-800 mb-4 flex items-center gap-2">
                                <FiBarChart2 className="w-5 h-5 text-slate-500" />
                                Comparative Analysis
                              </h3>

                              <Tabs defaultValue="consensus" className="w-full">
                                <TabsList className="w-full justify-start bg-slate-100/60 rounded-xl p-1 h-auto">
                                  <TabsTrigger value="consensus" className="text-xs rounded-lg">
                                    Consensus ({consensus.length})
                                  </TabsTrigger>
                                  <TabsTrigger value="contradictions" className="text-xs rounded-lg">
                                    Contradictions ({contradictions.length})
                                  </TabsTrigger>
                                  <TabsTrigger value="gaps" className="text-xs rounded-lg">
                                    Gaps ({gaps.length})
                                  </TabsTrigger>
                                </TabsList>

                                <TabsContent value="consensus" className="mt-4 space-y-3">
                                  {consensus.length === 0 ? (
                                    <p className="text-sm text-slate-400">No consensus points identified.</p>
                                  ) : (
                                    consensus.map((item, idx) => (
                                      <div key={idx} className="p-4 bg-green-50/50 rounded-xl border border-green-100">
                                        <div className="flex items-start gap-2">
                                          <FiCheckCircle className="w-4 h-4 text-green-500 shrink-0 mt-0.5" />
                                          <div>
                                            <p className="text-sm text-slate-700 leading-relaxed">{item?.point ?? ''}</p>
                                            <div className="flex flex-wrap gap-1.5 mt-2">
                                              {Array.isArray(item?.sources) && item.sources.map((src, si) => (
                                                <Badge key={si} variant="outline" className="text-[10px] bg-white">
                                                  {src}
                                                </Badge>
                                              ))}
                                            </div>
                                          </div>
                                        </div>
                                      </div>
                                    ))
                                  )}
                                </TabsContent>

                                <TabsContent value="contradictions" className="mt-4 space-y-3">
                                  {contradictions.length === 0 ? (
                                    <p className="text-sm text-slate-400">No contradictions identified.</p>
                                  ) : (
                                    contradictions.map((item, idx) => (
                                      <div key={idx} className="p-4 bg-amber-50/50 rounded-xl border border-amber-100">
                                        <div className="flex items-start gap-2">
                                          <FiAlertCircle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                                          <div>
                                            <p className="text-sm font-medium text-slate-700">{item?.topic ?? ''}</p>
                                            <p className="text-sm text-slate-500 leading-relaxed mt-1">{item?.details ?? ''}</p>
                                          </div>
                                        </div>
                                      </div>
                                    ))
                                  )}
                                </TabsContent>

                                <TabsContent value="gaps" className="mt-4 space-y-3">
                                  {gaps.length === 0 ? (
                                    <p className="text-sm text-slate-400">No research gaps identified.</p>
                                  ) : (
                                    gaps.map((item, idx) => (
                                      <div key={idx} className="p-4 bg-red-50/50 rounded-xl border border-red-100">
                                        <div className="flex items-start gap-2">
                                          <FiSearch className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                                          <div>
                                            <p className="text-sm font-medium text-slate-700">{item?.topic ?? ''}</p>
                                            <p className="text-sm text-slate-500 leading-relaxed mt-1">{item?.description ?? ''}</p>
                                          </div>
                                        </div>
                                      </div>
                                    ))
                                  )}
                                </TabsContent>
                              </Tabs>
                            </GlassCard>
                          </div>

                          {/* References Panel */}
                          <div ref={(el) => { sectionRefs.current['references'] = el }}>
                            <GlassCard className="p-6">
                              <div className="flex items-center justify-between mb-4">
                                <h3 className="font-serif font-semibold text-base tracking-tight text-slate-800 flex items-center gap-2">
                                  <FiBookOpen className="w-5 h-5 text-slate-500" />
                                  References & Citations
                                </h3>
                                <div className="flex items-center gap-2">
                                  <div className="flex bg-slate-100/60 rounded-lg p-0.5">
                                    <button
                                      onClick={() => setCitationFormat('apa')}
                                      className={cn(
                                        'px-3 py-1 text-xs rounded-md transition-colors font-medium',
                                        citationFormat === 'apa' ? 'bg-white text-slate-800 shadow-sm' : 'text-slate-500'
                                      )}
                                    >
                                      APA
                                    </button>
                                    <button
                                      onClick={() => setCitationFormat('ieee')}
                                      className={cn(
                                        'px-3 py-1 text-xs rounded-md transition-colors font-medium',
                                        citationFormat === 'ieee' ? 'bg-white text-slate-800 shadow-sm' : 'text-slate-500'
                                      )}
                                    >
                                      IEEE
                                    </button>
                                  </div>
                                  <Button variant="outline" size="sm" className="gap-1.5 text-xs h-7" onClick={handleCopyAllRefs}>
                                    <FiCopy className="w-3 h-3" />
                                    Copy All
                                  </Button>
                                </div>
                              </div>

                              {citations.length === 0 ? (
                                <p className="text-sm text-slate-400">No citations available.</p>
                              ) : (
                                <div className="space-y-2">
                                  {citations.map((cit, idx) => (
                                    <div key={idx} className="flex items-start gap-3 p-3 bg-white/50 rounded-xl border border-slate-100 group">
                                      <span className="text-[10px] font-mono text-slate-400 bg-slate-100 px-1.5 py-0.5 rounded mt-0.5 shrink-0">
                                        {cit?.citation_id ?? `[${idx + 1}]`}
                                      </span>
                                      <p className="text-xs font-mono text-slate-600 leading-relaxed flex-1">
                                        {citationFormat === 'apa' ? (cit?.apa_format ?? '') : (cit?.ieee_format ?? '')}
                                      </p>
                                      <div className="opacity-0 group-hover:opacity-100 transition-opacity">
                                        <CopyButton text={citationFormat === 'apa' ? (cit?.apa_format ?? '') : (cit?.ieee_format ?? '')} />
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              )}

                              {/* Reference List */}
                              {referenceList.length > 0 && (
                                <div className="mt-6">
                                  <Separator className="mb-4" />
                                  <h4 className="text-xs uppercase tracking-wider text-slate-400 font-semibold mb-3">Full Reference List</h4>
                                  <div className="space-y-1.5">
                                    {referenceList.map((ref, idx) => (
                                      <p key={idx} className="text-xs font-mono text-slate-500 leading-relaxed pl-4 border-l-2 border-slate-200">
                                        {ref ?? ''}
                                      </p>
                                    ))}
                                  </div>
                                </div>
                              )}
                            </GlassCard>
                          </div>

                          {/* Research Quality Assessment */}
                          <div ref={(el) => { sectionRefs.current['quality'] = el }}>
                            <GlassCard className="p-6">
                              <h3 className="font-serif font-semibold text-base tracking-tight text-slate-800 mb-3 flex items-center gap-2">
                                <FiCheckCircle className="w-5 h-5 text-emerald-500" />
                                Research Quality Assessment
                              </h3>
                              <div className="text-sm text-slate-600 leading-relaxed">
                                {renderMarkdown(displayData?.research_quality_assessment ?? 'No quality assessment available.')}
                              </div>
                            </GlassCard>
                          </div>
                        </div>

                        {/* Section Nav - 1/6 (sticky) */}
                        <div className="hidden xl:block xl:col-span-1">
                          <div className="sticky top-6">
                            <GlassCard className="p-4">
                              <p className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold mb-3">Sections</p>
                              <SectionNav activeSection={activeSection} onSelect={scrollToSection} />
                            </GlassCard>
                          </div>
                        </div>
                      </div>
                    ) : null}
                  </div>
                )}

                {/* ====== LIBRARY SCREEN ====== */}
                {activeScreen === 'library' && (
                  <div className="space-y-6">
                    {/* Search */}
                    <GlassCard className="p-4">
                      <div className="relative">
                        <FiSearch className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                        <Input
                          placeholder="Search briefs by topic..."
                          value={librarySearch}
                          onChange={(e) => setLibrarySearch(e.target.value)}
                          className="pl-10 bg-white/70 border-slate-200"
                        />
                      </div>
                    </GlassCard>

                    {/* Grid */}
                    {filteredBriefs.length === 0 && !sampleDataOn ? (
                      <div className="text-center py-20">
                        <FiBookOpen className="w-12 h-12 text-slate-200 mx-auto mb-4" />
                        <p className="text-slate-500 text-sm font-medium">No saved research briefs</p>
                        <p className="text-xs text-slate-400 mt-1.5 max-w-xs mx-auto leading-relaxed">
                          Start by uploading research documents on the Dashboard. Your analysis briefs will appear here.
                        </p>
                        <Button variant="outline" size="sm" className="mt-4 gap-1.5" onClick={() => setActiveScreen('dashboard')}>
                          <FiHome className="w-3.5 h-3.5" />
                          Go to Dashboard
                        </Button>
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                        {(sampleDataOn && filteredBriefs.length === 0 ? [{
                          id: 'sample-lib-1',
                          topic: SAMPLE_BRIEF.research_topic,
                          date: new Date().toISOString(),
                          sourcesCount: SAMPLE_BRIEF.sources_analyzed,
                          processingTime: 47,
                          data: SAMPLE_BRIEF,
                        }] : filteredBriefs).map(brief => {
                          const briefCi = Array.isArray(brief?.data?.competitive_intelligence) ? brief.data.competitive_intelligence : []
                          const briefTf = Array.isArray(brief?.data?.technical_feasibility) ? brief.data.technical_feasibility : []
                          const briefBmi = Array.isArray(brief?.data?.business_model_implications) ? brief.data.business_model_implications : []
                          const insightCount = briefCi.length + briefTf.length + briefBmi.length
                          const topTwo = Array.isArray(brief?.data?.top_actionable_insights) ? brief.data.top_actionable_insights.slice(0, 2) : []

                          return (
                            <GlassCard key={brief.id} onClick={() => openBrief(brief)} className="p-5 hover:shadow-lg transition-shadow group">
                              <div className="flex items-start justify-between mb-3">
                                <div className="w-10 h-10 rounded-lg bg-slate-100 flex items-center justify-center shrink-0">
                                  <FiFileText className="w-5 h-5 text-slate-400" />
                                </div>
                                <button
                                  onClick={(e) => { e.stopPropagation(); handleDeleteBrief(brief.id) }}
                                  className="p-1.5 rounded-md hover:bg-red-50 text-slate-300 hover:text-red-500 transition-colors opacity-0 group-hover:opacity-100"
                                >
                                  <FiTrash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>

                              <h3 className="font-serif font-semibold text-sm tracking-tight text-slate-800 mb-2 line-clamp-2">
                                {brief?.topic ?? 'Untitled Research'}
                              </h3>

                              <div className="flex items-center gap-2 mb-3 flex-wrap">
                                <Badge variant="outline" className="text-[10px]">{brief?.sourcesCount ?? 0} sources</Badge>
                                <Badge variant="outline" className="text-[10px]">{insightCount} insights</Badge>
                              </div>

                              {topTwo.length > 0 && (
                                <div className="space-y-1.5 mb-3">
                                  {topTwo.map((ti, idx) => (
                                    <p key={idx} className="text-xs text-slate-500 leading-relaxed line-clamp-2">
                                      {ti?.insight ?? ''}
                                    </p>
                                  ))}
                                </div>
                              )}

                              <div className="flex items-center gap-1.5 flex-wrap">
                                {briefCi.length > 0 && (
                                  <Badge className="text-[9px] bg-[hsl(12,76%,61%)]/10 text-[hsl(12,76%,61%)] border-0">Competitive</Badge>
                                )}
                                {briefTf.length > 0 && (
                                  <Badge className="text-[9px] bg-[hsl(173,58%,39%)]/10 text-[hsl(173,58%,39%)] border-0">Technical</Badge>
                                )}
                                {briefBmi.length > 0 && (
                                  <Badge className="text-[9px] bg-[hsl(43,74%,66%)]/10 text-[hsl(43,74%,66%)] border-0">Business</Badge>
                                )}
                              </div>

                              <Separator className="my-3" />
                              <div className="flex items-center justify-between">
                                <span className="text-[10px] text-slate-400">
                                  {brief?.date ? new Date(brief.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : ''}
                                </span>
                                <span className="text-[10px] text-slate-400">{brief?.processingTime ?? 0}s processing</span>
                              </div>
                            </GlassCard>
                          )
                        })}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </ScrollArea>
          </main>
        </div>
      </TooltipProvider>
    </ErrorBoundary>
  )
}
