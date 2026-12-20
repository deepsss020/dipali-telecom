import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ShieldCheck, Smartphone, Wrench } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { ResilientImage } from '../components/ResilientImage';
import { Reveal } from '../components/Reveal';

export function AboutPage() {
  const { settings } = useStore();

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 space-y-14">
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
        <Reveal className="lg:col-span-6 flex flex-col justify-center">
          <p className="text-xs font-semibold tracking-[0.12em] text-[#C2410C] mb-2">
            ABOUT DIPALI TELECOM
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-[#18181B] tracking-tight mb-4">
            Technology. Restored.
          </h1>
          <p className="text-base text-[#71717A] leading-relaxed mb-4">
            Dipali Telecom is a dedicated mobile repairing, smartphone accessories, and mobile care
            shop focused on dependable device restoration and everyday hardware essentials.
          </p>
          <p className="text-sm text-[#71717A] leading-relaxed mb-6">
            Whether a smartphone needs a display assembly, fresh battery, charging port attention,
            or a reliable fast charger and tempered glass, we combine transparent diagnostic
            communication with practical accessories in one shop.
          </p>
          {settings.ownerName && (
            <p className="text-sm font-medium text-[#18181B] mb-6">
              Managed by: <span className="font-bold">{settings.ownerName}</span>
            </p>
          )}
          <div className="flex flex-wrap gap-3">
            <Link
              to="/repair"
              className="dt-btn-lift group px-5 py-3 bg-[#C2410C] hover:bg-[#9A3412] text-white text-sm font-semibold inline-flex items-center gap-2"
            >
              Explore Repair Services <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" />
            </Link>
            <Link
              to="/contact"
              className="dt-btn-lift px-5 py-3 border border-[#18181B] text-[#18181B] hover:bg-[#18181B] hover:text-white text-sm font-semibold"
            >
              Visit or Contact Us
            </Link>
          </div>
        </Reveal>

        <Reveal variant="mask" delay={120} className="lg:col-span-6 bg-white border border-[#E4E4E7] p-3 overflow-hidden">
          <div className="group w-full h-full overflow-hidden">
            <ResilientImage
              src="/src/assets/images/about_repair_bench_1797425634122.jpg"
              alt="Illustrative smartphone repair workstation with microscope and ESD-safe mat"
              loading="eager"
              sizes="(min-width: 1024px) 560px, calc(100vw - 56px)"
              className="w-full h-full object-cover min-h-[280px] transition-transform duration-500 ease-out group-hover:scale-[1.03]"
            />
          </div>
        </Reveal>
      </section>

      <section className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Reveal delay={0} className="h-full">
          <div className="dt-accent-rule h-full bg-white border border-[#E4E4E7] p-6 transition-shadow duration-300 hover:shadow-sm">
            <Wrench className="w-6 h-6 text-[#EA580C] mb-3" />
            <h2 className="font-display text-lg font-bold text-[#18181B] mb-2">Our Mission</h2>
            <p className="text-sm text-[#71717A] leading-relaxed">
              Deliver honest device diagnostics, clear in-store guidance, and reliable mobile
              care so customers can extend the life of their smartphones with confidence.
            </p>
          </div>
        </Reveal>

        <Reveal delay={80} className="h-full">
          <div className="dt-accent-rule h-full bg-white border border-[#E4E4E7] p-6 transition-shadow duration-300 hover:shadow-sm">
            <Smartphone className="w-6 h-6 text-[#EA580C] mb-3" />
            <h2 className="font-display text-lg font-bold text-[#18181B] mb-2">Our Vision</h2>
            <p className="text-sm text-[#71717A] leading-relaxed">
              Be the local benchmark for transparent smartphone servicing and compatible mobile
              accessories — Repair. Upgrade. Connect.
            </p>
          </div>
        </Reveal>

        <Reveal delay={160} className="h-full">
          <div className="dt-accent-rule h-full bg-white border border-[#E4E4E7] p-6 transition-shadow duration-300 hover:shadow-sm">
            <ShieldCheck className="w-6 h-6 text-[#EA580C] mb-3" />
            <h2 className="font-display text-lg font-bold text-[#18181B] mb-2">
              Customer Commitment
            </h2>
            <p className="text-sm text-[#71717A] leading-relaxed">
              Every smartphone undergoes physical confirmation before work starts, and we never request
              sensitive screen-lock PINs, passwords, or financial credentials online.
            </p>
          </div>
        </Reveal>
      </section>
    </div>
  );
}
