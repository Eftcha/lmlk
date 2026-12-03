import "./print.css";

export default function PrintLayout({ children }: LayoutProps<"/print">) {
  return <div className="print-sheet min-h-screen bg-neutral-100 pb-8 text-neutral-900 print:bg-white print:pb-0">{children}</div>;
}
