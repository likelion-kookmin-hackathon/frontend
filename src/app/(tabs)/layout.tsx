import BottomTab from "@/components/BottomTab";

export default function TabsLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <BottomTab />
    </>
  );
}
