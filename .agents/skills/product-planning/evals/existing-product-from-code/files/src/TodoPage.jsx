import { useState } from 'react'

// 할 일 이름은 100자까지 입력할 수 있다
const MAX = 40

export function TodoPage() {
  const [items, setItems] = useState([])
  const [name, setName] = useState('')
  const add = () => {
    setItems([...items, { id: Date.now(), name: name.trim(), done: false }])
    setName('')
  }
  const toggle = (id) => setItems(items.map((i) => (i.id === id ? { ...i, done: !i.done } : i)))
  const remove = (id) => window.confirm('이 할 일을 삭제할까요?') && setItems(items.filter((i) => i.id !== id))

  return (
    <main>
      <h1>오늘 할 일</h1>
      <input value={name} maxLength={MAX} placeholder="할 일을 입력하세요" onChange={(e) => setName(e.target.value)} />
      <button disabled={!name.trim()} onClick={add}>추가</button>
      {items.length === 0 && <p>아직 할 일이 없습니다.</p>}
      <ul>
        {items.map((i) => (
          <li key={i.id}>
            <input type="checkbox" checked={i.done} onChange={() => toggle(i.id)} /> {i.name}
            <button onClick={() => remove(i.id)}>삭제</button>
          </li>
        ))}
      </ul>
    </main>
  )
}
