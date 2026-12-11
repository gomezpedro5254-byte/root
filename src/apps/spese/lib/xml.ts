/**
 * A small, strict XML reader for bank statements (no DTD, no external entities,
 * nothing executed). Namespace prefixes are dropped from names.
 */

export interface XmlNode {
  name: string
  attrs: Record<string, string>
  children: XmlNode[]
  text: string
}

const ENT: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" }
function decode(s: string): string {
  return s.replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (all, e: string) => {
    if (e[0] === '#') {
      const n = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10)
      return Number.isFinite(n) && n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : ''
    }
    return ENT[e] ?? all
  })
}
const local = (n: string) => n.slice(n.indexOf(':') + 1)

/** Throws 'bad-xml'. */
export function parseXml(src: string): XmlNode {
  const root: XmlNode = { name: '#root', attrs: {}, children: [], text: '' }
  const stack: XmlNode[] = [root]
  let i = 0
  const fail = (): never => {
    throw new Error('bad-xml')
  }
  while (i < src.length) {
    const lt = src.indexOf('<', i)
    const top = stack[stack.length - 1]!
    if (lt < 0) {
      top.text += decode(src.slice(i))
      break
    }
    if (lt > i) top.text += decode(src.slice(i, lt))
    if (src.startsWith('<?', lt)) {
      const e = src.indexOf('?>', lt)
      if (e < 0) fail()
      i = e + 2
    } else if (src.startsWith('<!--', lt)) {
      const e = src.indexOf('-->', lt)
      if (e < 0) fail()
      i = e + 3
    } else if (src.startsWith('<![CDATA[', lt)) {
      const e = src.indexOf(']]>', lt)
      if (e < 0) fail()
      top.text += src.slice(lt + 9, e)
      i = e + 3
    } else if (src.startsWith('<!', lt)) {
      fail() // DOCTYPE and friends are not allowed
    } else if (src.startsWith('</', lt)) {
      const e = src.indexOf('>', lt)
      if (e < 0) fail()
      const name = local(src.slice(lt + 2, e).trim())
      const node = stack.pop()
      if (!node || node === root || node.name !== name) fail()
      i = e + 1
    } else {
      const e = src.indexOf('>', lt)
      if (e < 0) fail()
      let body = src.slice(lt + 1, e)
      const selfClose = body.endsWith('/')
      if (selfClose) body = body.slice(0, -1)
      const m = /^([\w:.-]+)/.exec(body)
      if (!m) fail()
      const node: XmlNode = { name: local(m![1]!), attrs: {}, children: [], text: '' }
      for (const a of body.slice(m![1]!.length).matchAll(/([\w:.-]+)\s*=\s*("([^"]*)"|'([^']*)')/g)) node.attrs[local(a[1]!)] = decode(a[3] ?? a[4] ?? '')
      top.children.push(node)
      if (!selfClose) stack.push(node)
      if (stack.length > 64) fail()
      i = e + 1
    }
  }
  if (stack.length !== 1) fail()
  return root
}

/** First descendant along a path of names, e.g. child(n, 'BookgDt', 'Dt'). */
export function child(n: XmlNode | undefined, ...path: string[]): XmlNode | undefined {
  let cur = n
  for (const p of path) cur = cur?.children.find((c) => c.name === p)
  return cur
}
export const textOf = (n: XmlNode | undefined, ...path: string[]) => child(n, ...path)?.text.trim() ?? ''

/** Every descendant with this name (depth first). */
export function all(n: XmlNode, name: string, out: XmlNode[] = []): XmlNode[] {
  for (const c of n.children) {
    if (c.name === name) out.push(c)
    else all(c, name, out)
  }
  return out
}
