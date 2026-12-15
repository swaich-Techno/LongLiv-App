export const metadata = {
  title: "LongLiv Assist · Prototype 1.2",
  manifest: "/assist.webmanifest",
  appleWebApp: { capable: true, title: "LongLiv Assist" },
  icons: { apple: "/ll-assist-180.png" },
};
import Portal from "./portal";
export default function Page() {
  return <Portal management={false} />;
}
