import { useId, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react'
import { useDismissablePopover } from '@genoffice/ui'
import { homeChatsActions, useHomeChats } from '../home-chats-store'
import { useI18n } from '../locale'
import { chatHostElement } from './chat-column-store'
import { chatColumnStrings } from './chat-column-strings'

export function ConversationTabs({ title, onRename }: { title: string; onRename: () => void }) {
  const { t, lang } = useI18n()
  const { threads, activeChat, columnTabs, emptyTab } = useHomeChats()
  const current = activeChat ?? ''
  const [open, setOpen] = useState(false)
  const trigger = useRef<HTMLButtonElement>(null)
  const list = useRef<HTMLDivElement>(null)
  const listId = useId()
  const label = chatColumnStrings(lang).history
  const names = new Map(threads.map((thread) => [thread.chatId, thread.label]))
  if (emptyTab && !names.has(emptyTab)) names.set(emptyTab, t('askThreadNew'))
  names.set(current, title || names.get(current) || t('askThreadNew'))
  const tabs = columnTabs.filter((id) => names.has(id))
  useLayoutEffect(() => setOpen(false), [current])

  useDismissablePopover(open, () => setOpen(false), {
    inside: () => [trigger.current, list.current],
  })
  useLayoutEffect(() => {
    if (!open) return
    list.current?.querySelector<HTMLButtonElement>('[aria-checked="true"]')?.focus()
  }, [open])

  const select = (id: string): void => {
    setOpen(false)
    if (id !== current) homeChatsActions()?.open(id)
    requestAnimationFrame(() => {
      if (!document.querySelector('[aria-modal="true"]'))
        chatHostElement().querySelector<HTMLTextAreaElement>('textarea')?.focus()
    })
  }

  const move = (event: KeyboardEvent<HTMLDivElement>, vertical: boolean): void => {
    if (vertical && event.key === 'Tab') {
      // Let the browser continue from the trigger in either direction.
      trigger.current?.focus()
      setOpen(false)
      return
    }
    if (event.key === 'Escape' && vertical) {
      event.preventDefault()
      event.stopPropagation()
      setOpen(false)
      trigger.current?.focus()
      return
    }
    const buttons = [...event.currentTarget.querySelectorAll('button')]
    const index = buttons.indexOf(event.target as HTMLButtonElement)
    const rtl = !vertical && getComputedStyle(event.currentTarget).direction === 'rtl'
    const next = vertical ? 'ArrowDown' : rtl ? 'ArrowLeft' : 'ArrowRight'
    const prev = vertical ? 'ArrowUp' : rtl ? 'ArrowRight' : 'ArrowLeft'
    if (index < 0 || ![next, prev, 'Home', 'End'].includes(event.key)) return
    event.preventDefault()
    const n = buttons.length
    const target =
      event.key === 'Home'
        ? 0
        : event.key === 'End'
          ? n - 1
          : (index + (event.key === next ? 1 : -1) + n) % n
    buttons[target]?.focus()
  }

  return (
    <>
      <div
        className="chat-column-tabs"
        role="tablist"
        aria-label={t('askThreadsTitle')}
        onKeyDown={(e) => move(e, false)}
      >
        {tabs.map((id) => (
          <button
            className="chat-column-title"
            type="button"
            role="tab"
            key={id}
            aria-selected={id === current}
            tabIndex={id === current ? 0 : -1}
            title={names.get(id)}
            onClick={() => {
              if (id !== current) select(id)
            }}
            onDoubleClick={id === current ? onRename : undefined}
          >
            {names.get(id)}
          </button>
        ))}
      </div>
      {names.size > 1 && (
        <button
          className="chat-column-close chat-column-history"
          type="button"
          ref={trigger}
          aria-label={label}
          title={label}
          aria-haspopup="menu"
          aria-expanded={open}
          aria-controls={open ? listId : undefined}
          onClick={() => setOpen(!open)}
          onKeyDown={(event) => {
            if (event.key === 'ArrowDown') {
              event.preventDefault()
              setOpen(true)
            }
          }}
        >
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
            <path
              d="m3.5 6 4.5 4.5L12.5 6"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </button>
      )}
      {open && (
        <div
          className="chat-column-list"
          ref={list}
          id={listId}
          role="menu"
          aria-label={label}
          onKeyDown={(e) => move(e, true)}
          onBlur={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget) && e.relatedTarget !== trigger.current)
              setOpen(false)
          }}
        >
          {Array.from(names, ([id, name]) => (
            <button
              type="button"
              role="menuitemradio"
              aria-checked={id === current}
              key={id}
              tabIndex={-1}
              title={name}
              onClick={() => select(id)}
            >
              <span>{name}</span>
              {id === current && (
                <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                  <path
                    d="m3 8 3.5 3.5L13 5"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              )}
            </button>
          ))}
        </div>
      )}
    </>
  )
}
