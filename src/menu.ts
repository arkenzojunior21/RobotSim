import { useEffect } from "react"
import { getPads } from "./runtime"

function direction(pad: Gamepad) {
  const down = (i: number) => pad.buttons[i]?.pressed
  const [x = 0, y = 0] = pad.axes
  if (down(9)) return "start"
  if (down(0)) return "ok"
  if (down(1)) return "back"
  if (down(4)) return "prev"
  if (down(5)) return "next"
  if (down(12)) return "up"
  if (down(13)) return "down"
  if (down(14)) return "left"
  if (down(15)) return "right"
  if (Math.max(Math.abs(x), Math.abs(y)) < 0.62) return ""
  return Math.abs(x) > Math.abs(y) ? (x < 0 ? "left" : "right") : y < 0 ? "up" : "down"
}
type Key = ReturnType<typeof direction>

function move(items: HTMLElement[], active: HTMLElement, key: Key) {
  const i = items.indexOf(active)
  if (key === "next" || key === "prev")
    return items[(i + items.length + (key === "next" ? 1 : -1)) % items.length]
  const horizontal = key === "left" || key === "right"
  const sign = key === "left" || key === "up" ? -1 : 1
  const box = active.getBoundingClientRect()
  let best = Infinity,
    target = active
  for (const item of items) {
    const b = item.getBoundingClientRect()
    const dx = b.left + b.width / 2 - box.left - box.width / 2
    const dy = b.top + b.height / 2 - box.top - box.height / 2
    const along = (horizontal ? dx : dy) * sign
    const cross = Math.abs(horizontal ? dy : dx)
    if (along < 5 || cross > along * 2) continue
    const cost = along + cross * 2
    if (cost < best) {
      target = item
      best = cost
    }
  }
  return target
}

function adjust(field: HTMLSelectElement | HTMLInputElement, step: number) {
  if (field instanceof HTMLSelectElement) {
    const options = Array.from(field.options).filter((o) => !o.disabled)
    if (!options.length) return
    const current = options.findIndex((o) => o.selected)
    field.value = options[current < 0 ? 0 : (current + step + options.length) % options.length].value
    field.dispatchEvent(new Event("change", { bubbles: true }))
  } else {
    if (step > 0) field.stepUp()
    else field.stepDown()
    field.dispatchEvent(new Event("input", { bubbles: true }))
  }
}

export function useMenu() {
  useEffect(() => {
    const tip = document.createElement("div")
    tip.className = "hint-popup"
    tip.role = "tooltip"
    let timer = 0
    function hide() {
      clearTimeout(timer)
      tip.remove()
    }
    function hint(el: HTMLElement, text: string) {
      hide()
      if (!text || !el.isConnected || !el.getClientRects().length) return
      tip.textContent = text
      const dialog = el.closest("dialog")
      ;(dialog ?? document.body).append(tip)
      const b = el.getBoundingClientRect()
      tip.style.left =
        Math.max(6, Math.min(innerWidth - tip.offsetWidth - 6, b.left + (b.width - tip.offsetWidth) / 2)) +
        "px"
      tip.style.top = (b.top > tip.offsetHeight + 12 ? b.top - tip.offsetHeight - 8 : b.bottom + 8) + "px"
      timer = window.setTimeout(hide, 2400)
    }
    function describe(el: HTMLElement) {
      if (el instanceof HTMLSelectElement || el instanceof HTMLInputElement) {
        const name =
          el.getAttribute("aria-label") || el.closest("label")?.firstChild?.textContent?.trim() || ""
        return document.body.classList.contains("pad-mode") && el.type !== "checkbox"
          ? name + " · ✕ Ubah nilai"
          : name
      }
      return el.dataset.hint || el.getAttribute("aria-label") || el.innerText.trim()
    }
    function hover(e: Event) {
      const el = (e.target as Element).closest<HTMLElement>("button,select,input")
      if (!el || el.matches(":disabled") || el.closest(".touch-controls")) return
      if (e.type === "pointerout" || e.type === "focusout") {
        hide()
        return
      }
      if (e.type === "pointerover" && (e as PointerEvent).pointerType !== "mouse") return
      hide()
      if (e.type === "click") {
        if (el instanceof HTMLButtonElement && el.hasAttribute("aria-pressed"))
          requestAnimationFrame(() => hint(el, describe(el)))
      } else timer = window.setTimeout(() => hint(el, describe(el)), 320)
    }
    const events = ["pointerover", "pointerout", "click", "focusin", "focusout"]
    events.forEach((name) => document.addEventListener(name, hover))
    window.addEventListener("resize", hide)
    window.addEventListener("scroll", hide, true)
    let editing: HTMLSelectElement | HTMLInputElement | null = null
    function clear() {
      editing?.removeAttribute("data-adjust")
      editing = null
      document.body.classList.remove("pad-mode")
      hide()
    }
    window.addEventListener("pointerdown", clear)
    window.addEventListener("keydown", clear)
    function navigate(key: Key) {
      const modal = document.querySelector("dialog[open]")
      const root = modal ?? document
      const items = Array.from(
        root.querySelectorAll<HTMLElement>("button:enabled,select:enabled,input:enabled,a[href]"),
      ).filter((el) => el.getClientRects().length)
      const active = document.activeElement as HTMLElement
      const primary = root.querySelector<HTMLElement>(
        ".launch .primary:enabled,.verdict .primary:enabled,.enter",
      )
      document.body.classList.add("pad-mode")
      if (editing && editing !== active) clear()
      if (editing) {
        if (["ok", "back", "start"].includes(key)) {
          clear()
          document.body.classList.add("pad-mode")
          return
        }
        adjust(editing, ["right", "down", "next"].includes(key) ? 1 : -1)
        hint(
          editing,
          (editing instanceof HTMLSelectElement ? editing.selectedOptions[0]?.text : editing.value) +
            " · ✕ Selesai",
        )
        return
      }
      if (key === "back") {
        modal?.querySelector<HTMLButtonElement>('[aria-label="Tutup"]')?.click()
        hide()
        return
      }
      if (modal && items.length === 1 && (key === "down" || key === "up")) {
        modal.scrollBy({ top: key === "down" ? 120 : -120 })
        return
      }
      if (key === "start" && primary) {
        active.blur()
        clear()
        primary.click()
        return
      }
      if (!items.includes(active)) {
        ;(primary ?? items[0])?.focus()
        return
      }
      if (key === "ok") {
        if (
          active instanceof HTMLSelectElement ||
          (active instanceof HTMLInputElement && ["range", "number"].includes(active.type))
        ) {
          editing = active
          active.dataset.adjust = "true"
          hint(active, "← → Ubah nilai · ✕ Selesai")
        } else active.click()
        return
      }
      move(items, active, key).focus()
    }
    // Read held inputs during play too, so a held drive button cannot dismiss a result.
    const previous = new Map<number, { key: Key; repeat: number }>()
    let frame = 0
    function poll(now: number) {
      frame = requestAnimationFrame(poll)
      const pads = getPads()
      for (const index of previous.keys()) if (!pads.some((p) => p.index === index)) previous.delete(index)
      for (const pad of pads) {
        if(document.querySelector('[data-calibrating="true"]')){
          previous.delete(pad.index)
          continue
        }
        const key = direction(pad)
        const last = previous.get(pad.index)
        const changed = last?.key !== key
        if (!changed && (now < last.repeat || !key || ["ok", "back", "start"].includes(key))) continue
        previous.set(pad.index, { key, repeat: now + (changed ? 430 : 160) })
        if (!key || !document.hasFocus() || !last) continue
        const playing = !!document.querySelector(".in-match .pause")
        if (playing && key === "start") {
          const action =
            document.querySelector<HTMLButtonElement>(".resume") ??
            document.querySelector<HTMLButtonElement>('.pause[data-options="true"]')
          action?.click()
        } else if (!playing || document.querySelector("dialog[open]")) navigate(key)
      }
    }
    frame = requestAnimationFrame(poll)
    return () => {
      cancelAnimationFrame(frame)
      events.forEach((name) => document.removeEventListener(name, hover))
      window.removeEventListener("resize", hide)
      window.removeEventListener("scroll", hide, true)
      window.removeEventListener("pointerdown", clear)
      window.removeEventListener("keydown", clear)
      clear()
    }
  }, [])
}
