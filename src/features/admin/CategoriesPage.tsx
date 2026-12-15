import { useState } from 'react'
import { api, useData } from '../../ports'
import { errorText, useApp } from '../../components/state'
import { Btn, Card, Field, Label, Loading, Row, Sheet, cx } from '../../components/ui'

export default function CategoriesPage() {
  const { toast } = useApp()
  const cats = useData(() => api.catalog.categories())
  const items = useData(() => api.catalog.items())
  const [adding, setAdding] = useState(false)
  if (!cats.data || !items.data) return <Loading error={cats.error ?? items.error} />

  const count = (id: string) => items.data!.filter((i) => i.categoryId === id).length
  const toggle = async (id: string, hidden: boolean) => {
    try { await api.shop.setCategoryHidden(id, hidden) } catch (e) { toast(errorText(e)) }
  }
  return (
    <div>
      <Btn variant="primary" block onClick={() => setAdding(true)}>Add category</Btn>
      <Card className="mt-3">
        {cats.data.map((c) => (
          <Row key={c.id} title={<span className={cx(c.hidden && 'text-muted line-through')}>{c.name}</span>} sub={`${count(c.id)} items`}
            right={<Btn size="sm" variant="ghost" onClick={() => toggle(c.id, !c.hidden)}>{c.hidden ? 'Show' : 'Hide'}</Btn>} />
        ))}
      </Card>
      <div className="mt-2"><Label>A hidden category keeps its old sales in reports.</Label></div>
      {adding && <AddCategorySheet onClose={() => setAdding(false)} />}
    </div>
  )
}

function AddCategorySheet({ onClose }: { onClose: () => void }) {
  const { toast } = useApp()
  const [name, setName] = useState('')
  const [err, setErr] = useState('')
  const add = async () => {
    try {
      await api.shop.addCategory(name.trim())
      toast(`Category added · ${name.trim()}`)
      onClose()
    } catch (e) { setErr(errorText(e)) }
  }
  return (
    <Sheet onClose={onClose} title="New category" footer={<Btn variant="primary" block disabled={!name.trim()} onClick={add}>Add category</Btn>}>
      <Field label="Category name" error={err}><input className="inp" value={name} onChange={(e) => setName(e.target.value)} autoFocus placeholder="e.g. Smart watches" /></Field>
    </Sheet>
  )
}
