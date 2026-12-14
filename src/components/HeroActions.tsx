import { ArrowRight } from "lucide-react";
import { GlassButton } from "@/components/liquid-glass";

export function HeroActions({ latestPostHref }: { latestPostHref: string }) {
  return (
    <div className="pt-4 flex flex-wrap items-center justify-center gap-4">
      <GlassButton
        asChild
        material="tinted"
        size="lg"
        className="bg-[#0071e3] text-white hover:bg-[#0077ed] shadow-[0_10px_28px_-10px_rgba(0,113,227,0.65)]"
        icon={<ArrowRight className="size-4" />}
      >
        <a href={latestPostHref}>阅读最新一篇</a>
      </GlassButton>

      <GlassButton
        asChild
        material="clear"
        size="lg"
        tint={0.55}
        className="text-[#1d1d1f]"
      >
        <a href="/notes">浏览学习笔记</a>
      </GlassButton>
    </div>
  );
}

export default HeroActions;
