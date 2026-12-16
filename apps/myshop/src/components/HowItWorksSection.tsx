"use client"

import React from "react"
import { HOW_IT_WORKS_STEPS } from "../lib/migration-logic"

export function HowItWorksSection() {
  return (
    <section
      id="como-funciona"
      className="scroll-mt-20 bg-[#FAF9F7] py-20 sm:py-28"
    >
      <div className="mx-auto max-w-[1160px] px-5 sm:px-8">
        <div className="max-w-2xl">
          <p className="text-[13px] font-medium text-[#6B7280]">
            Do caos do chat para um processo sereno
          </p>
          <h2 className="mt-2.5 text-2xl sm:text-[36px] font-semibold tracking-[-0.02em] leading-[1.16] text-[#1A1C20] text-balance">
            Três passos simples para colocar a sua loja no ar
          </h2>
          <p className="mt-3.5 text-sm sm:text-base leading-[1.68] text-[#5A606D]">
            Não precisa de saber programar nem passar semanas a configurar ferramentas complicadas.
          </p>
        </div>

        <div className="mt-14 grid grid-cols-1 md:grid-cols-3 gap-7">
          {HOW_IT_WORKS_STEPS.map((item) => (
            <div
              key={item.step}
              className="rounded-3xl bg-white p-7 sm:p-8 shadow-[0_2px_20px_-6px_rgba(24,24,27,0.05)] flex flex-col justify-between"
            >
              <div>
                <span className="text-xs font-medium text-[#2563EB] tabular-nums">
                  Passo {item.step}
                </span>
                <h3 className="mt-3 text-lg sm:text-xl font-semibold tracking-[-0.015em] text-[#1A1C20]">
                  {item.title}
                </h3>
                <p className="mt-3 text-sm leading-[1.65] text-[#5A606D]">
                  {item.description}
                </p>
              </div>
              <p className="mt-6 text-xs font-medium text-[#6B7280]">
                {item.detail}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
