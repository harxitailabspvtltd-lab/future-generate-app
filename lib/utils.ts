import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function formatClassName(name: string, section?: string) {
  if (!name) return "";
  return section && section.trim() !== "" ? `${name}-${section}` : name;
}

