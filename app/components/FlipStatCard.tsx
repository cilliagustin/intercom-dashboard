"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import React from "react";

type Props = {
  titleFront: string;
  valueFront: React.ReactNode;

  titleBack: string;
  valueBack: React.ReactNode;

  flipped: boolean;
  onToggle: () => void;

  loadingFront?: boolean;
  loadingBack?: boolean;
};

export function FlipStatCard({
  titleFront,
  valueFront,
  titleBack,
  valueBack,
  flipped,
  onToggle,
  loadingFront,
  loadingBack,
}: Props) {
  const onKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      onToggle();
    }
  };

  return (
    <div
      className="flip-card"
      role="button"
      tabIndex={0}
      onClick={onToggle}
      onKeyDown={onKeyDown}
      aria-pressed={flipped}
    >
      <div className="flip-inner" data-flipped={flipped ? "true" : "false"}>
        {/* FRONT */}
        <div className="flip-face">
          <Card className="cursor-pointer select-none min-f">
            <CardHeader>
              <CardTitle className="text-sm text-muted-foreground">{titleFront}</CardTitle>
            </CardHeader>
            <CardContent className="text-3xl font-semibold">
              {loadingFront ? <Skeleton className="h-9 w-24" /> : valueFront}
            </CardContent>
          </Card>
        </div>

        {/* BACK */}
        <div className="flip-face flip-back absolute inset-0">
          <Card className="cursor-pointer select-none">
            <CardHeader>
              <CardTitle className="text-sm text-muted-foreground">{titleBack}</CardTitle>
            </CardHeader>
            <CardContent className="text-3xl font-semibold">
              {loadingBack ? <Skeleton className="h-9 w-24" /> : valueBack}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
