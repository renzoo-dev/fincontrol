import { useEffect, useState } from 'react';

// Tema da interface: claro, escuro ou o que o sistema operacional pedir.
//
// A Sprint 09 gerou o bloco `.dark` completo no index.css, mas nada no app
// aplicava a classe — era código morto. Este módulo é o único lugar que decide
// se `dark` está no <html>; nenhum componente mexe em classe de tema por conta
// própria.
//
// A chave e a regra de decisão estão DUPLICADAS no script inline do
// `index.html`, de propósito — ver o comentário de lá. Se uma mudar, a outra
// precisa mudar junto.
const STORAGE_KEY = 'fincontrol-theme';
const THEMES = ['light', 'dark', 'system'];

const darkQuery = window.matchMedia('(prefers-color-scheme: dark)');

// Quem quer saber quando o tema muda. Um Set (e não um array) porque o cleanup
// do useEffect precisa remover exatamente o listener que adicionou.
const listeners = new Set();

function readStored() {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    return THEMES.includes(stored) ? stored : 'system';
  } catch {
    // localStorage pode lançar (modo privativo, cookies bloqueados). O tema é
    // conveniência: falhar aqui não pode derrubar a aplicação.
    return 'system';
  }
}

let current = readStored();

/** O tema efetivo: 'system' vira 'light' ou 'dark' conforme o sistema. */
function resolveTheme(theme) {
  if (theme === 'system') return darkQuery.matches ? 'dark' : 'light';
  return theme;
}

function apply() {
  document.documentElement.classList.toggle('dark', resolveTheme(current) === 'dark');
}

function emit() {
  for (const listener of listeners) listener();
}

// Com 'system' escolhido, trocar o tema do sistema operacional precisa refletir
// na hora — sem recarregar a página.
darkQuery.addEventListener('change', () => {
  if (current !== 'system') return;
  apply();
  emit();
});

// Idempotente: o script inline do index.html já aplicou a classe antes do
// primeiro paint. Repetir aqui é o que garante que a interface continue correta
// caso aquele script seja removido — em vez de o tema falhar em silêncio.
apply();

function setTheme(next) {
  if (!THEMES.includes(next)) return;

  current = next;

  try {
    localStorage.setItem(STORAGE_KEY, next);
  } catch {
    // Sem persistência a escolha vale só para esta aba. Melhor do que quebrar.
  }

  apply();
  emit();
}

/**
 * @returns {{ theme: string, resolvedTheme: 'light'|'dark', setTheme: (t: string) => void }}
 *   `theme` é a escolha ('light' | 'dark' | 'system'); `resolvedTheme` é o que
 *   está realmente na tela — é ele que o Toaster do sonner precisa receber.
 */
function useTheme() {
  const [theme, setLocal] = useState(current);

  useEffect(() => {
    const listener = () => setLocal(current);
    listeners.add(listener);
    // Sincroniza uma vez na montagem: o valor pode ter mudado entre o primeiro
    // render deste componente e o efeito rodar.
    listener();
    return () => listeners.delete(listener);
  }, []);

  return { theme, resolvedTheme: resolveTheme(theme), setTheme };
}

export { useTheme, setTheme, THEMES, STORAGE_KEY };
