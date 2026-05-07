import './globals.css'

export const metadata = {
  title: 'SepsisAssess — NICE NG253 Clinical Decision Support',
  description: 'Evidence-based sepsis recognition, risk stratification and early management tool for adults ≥16 years based on NICE Guideline NG253 (November 2025)',
  keywords: 'sepsis, NEWS2, NICE NG253, sepsis assessment, clinical decision support',
}

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  )
}
