export const metadata = {
  title: "LL Management · Prototype 1.2",
  manifest: "/management.webmanifest",
  appleWebApp: { capable: true, title: "LL Management" },
  icons: { apple: "/ll-management-180.png" },
};
import Portal from "../portal";
export default function Page() {
  return <Portal management />;
}
