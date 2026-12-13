import "./style.css";
export const metadata = { title: "LongLiv Assist · Everyday support." };
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
