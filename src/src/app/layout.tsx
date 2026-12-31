import "@fontsource-variable/dm-sans";
import "@fontsource-variable/newsreader";
import "@fontsource-variable/newsreader/wght-italic.css";
import "./globals.css";
export const metadata = {
  title: "Arena — Live AI Debates",
  description:
    "Pose a question, watch four AI personalities debate, and vote for the most persuasive voice.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
