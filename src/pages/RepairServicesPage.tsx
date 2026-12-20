import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Clock, Phone, ShieldAlert } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatTelHref } from '../shared/domainHelpers';
import { ResilientImage } from '../components/ResilientImage';
import { Reveal } from '../components/Reveal';
import { ServiceGlyph } from '../components/ServiceGlyph';

const SERVICE_IMAGES: Record<string, { src: string; alt: string }> = {
  'screen-replacement': {
    src: '/src/assets/images/repair_screen_battery_1797611407308.jpg',
    alt: 'Smartphone OLED display assembly and precision drivers on an ESD workbench mat',
  },
  'battery-replacement': {
    src: '/src/assets/images/repair_battery_cell_1797611696261.jpg',
    alt: 'Open smartphone battery bay beside a matte black replacement lithium battery cell and burnt-orange spudger',
  },
  'charging-port-repair': {
    src: '/src/assets/images/repair_port_audio_1797611405821.jpg',
    alt: 'Smartphone USB-C charging port flex board assembly beside fine metallic tweezers',
  },
  'water-damage-repair': {
    src: '/src/assets/images/about_repair_bench_1797425634122.jpg',
    alt: 'Organized smartphone diagnostics workstation with microscope and clean ESD mat',
  },
  'motherboard-repair': {
    src: '/src/assets/images/repair_board_camera_1797611406418.jpg',
    alt: 'Smartphone motherboard PCB inspected under a stereo microscope lens',
  },
  'speaker-mic-repair': {
    src: '/src/assets/images/repair_speaker_mic_1797611696384.jpg',
    alt: 'Macro view of smartphone bottom speaker grille and microphone module beside precision tweezers and screw tray',
  },
  'camera-repair': {
    src: '/src/assets/images/repair_board_camera_1797611406418.jpg',
    alt: 'Triple-lens matte black smartphone camera module on precision workbench',
  },
  'software-troubleshooting': {
    src: '/src/assets/images/about_repair_bench_1797425634122.jpg',
    alt: 'Technical smartphone inspection and software troubleshooting workbench',
  },
  'network-connectivity-repair': {
    src: '/src/assets/images/repair_board_camera_1797611406418.jpg',
    alt: 'Smartphone logic board RF circuitry and diagnostic probe on warm ivory mat',
  },
  'mobile-diagnosis': {
    src: '/src/assets/images/about_repair_bench_1797425634122.jpg',
    alt: 'Complete smartphone hardware diagnosis workstation with organized tools',
  },
};

export function RepairServicesPage() {
  const { services, settings } = useStore();
  const displayPhone = settings.phone || '+91 7378158386';
  const telHref = formatTelHref(displayPhone);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12">
      <Reveal className="border-b border-[#E4E4E7] pb-8 mb-10 flex flex-col lg:flex-row lg:items-end justify-between gap-6">
        <div>
          <p className="text-xs font-semibold tracking-[0.12em] text-[#C2410C] mb-2">
            REPAIR SERVICES CATALOGUE
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-[#18181B] tracking-tight mb-3">
            Give Your Phone a Second Life.
          </h1>
          <p className="text-sm sm:text-base text-[#71717A] max-w-2xl">
            Every device undergoes physical bench inspection at Dipali Telecom before work begins.
            Independent repair care across {settings.supportedBrands.slice(0, 6).join(', ')} and other smartphone brands.
          </p>
        </div>
        <div className="flex flex-wrap gap-3 shrink-0">
          <a
            href={telHref}
            className="dt-btn-lift px-5 py-3 bg-white border border-[#18181B] text-[#18181B] hover:bg-[#18181B] hover:text-white text-sm font-semibold inline-flex items-center gap-2"
          >
            <Phone className="w-4 h-4" />
            Call Now
          </a>
          <Link
            to="/contact"
            className="dt-btn-lift group px-5 py-3 bg-[#C2410C] hover:bg-[#9A3412] text-white text-sm font-semibold inline-flex items-center gap-2"
          >
            Contact Us <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" />
          </Link>
        </div>
      </Reveal>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-12">
        {services.map((service, idx) => {
          const media = SERVICE_IMAGES[service.id];
          return (
            <Reveal key={service.id} delay={Math.min((idx % 2) * 80, 160)} className="h-full">
              <article
                id={service.id}
                className="group dt-accent-rule h-full bg-white border border-[#E4E4E7] hover:border-[#EA580C]/60 overflow-hidden flex flex-col justify-between transition-all duration-300 hover:-translate-y-0.5 hover:shadow-md"
              >
                <div>
                  {media && (
                    <div className="aspect-[16/9] bg-[#F4F3EF] overflow-hidden border-b border-[#E4E4E7]">
                      <ResilientImage
                        src={media.src}
                        alt={media.alt}
                        sizes="(min-width: 1024px) 380px, (min-width: 640px) 45vw, calc(100vw - 32px)"
                        className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04]"
                      />
                    </div>
                  )}
                  <div className="p-6">
                    <div className="flex items-start justify-between gap-4 mb-4">
                      <div className="w-11 h-11 bg-[#FFEDD5] text-[#EA580C] flex items-center justify-center shrink-0 transition-transform duration-250 group-hover:scale-105">
                        <ServiceGlyph iconKey={service.iconKey} className="w-5 h-5" />
                      </div>
                      <div className="text-right text-xs text-[#71717A] inline-flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5" />
                        <span>{service.typicalDuration}</span>
                      </div>
                    </div>
                    <h2 className="font-display text-xl font-bold text-[#18181B] mb-2">
                      {service.title}
                    </h2>
                    <p className="text-sm text-[#18181B] mb-2">{service.shortDescription}</p>
                    <p className="text-sm text-[#71717A] leading-relaxed">{service.details}</p>
                  </div>
                </div>

                <div className="px-6 py-4 border-t border-[#E4E4E7] flex flex-wrap items-center justify-between gap-3">
                  <span className="text-xs font-medium text-[#71717A]">
                    Physical bench inspection at store counter
                  </span>
                  <div className="flex items-center gap-2">
                    <a
                      href={telHref}
                      className="px-3.5 py-2 border border-[#E4E4E7] hover:border-[#18181B] text-xs font-semibold text-[#18181B] inline-flex items-center gap-1 transition-colors"
                    >
                      <Phone className="w-3.5 h-3.5" /> Call Now
                    </a>
                    <Link
                      to={`/contact?category=${encodeURIComponent('Mobile Repair Enquiry')}&item=${encodeURIComponent(service.title)}&subject=${encodeURIComponent(`${service.title} Enquiry`)}`}
                      className="group/btn px-4 py-2 bg-[#18181B] hover:bg-[#C2410C] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
                    >
                      Enquire Now
                      <ArrowRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover/btn:translate-x-0.5" />
                    </Link>
                  </div>
                </div>
              </article>
            </Reveal>
          );
        })}
      </div>

      <Reveal className="bg-[#FFEDD5] border border-[#E4E4E7] p-6 flex items-start gap-4">
        <ShieldAlert className="w-5 h-5 text-[#EA580C] shrink-0 mt-0.5" />
        <div className="text-sm text-[#18181B]">
          <p className="font-display font-bold mb-1">Important Inspection Notice</p>
          <p className="text-[#27272A]">
            Final repair work and component options are confirmed in person after physical device
            diagnosis. Dipali Telecom never asks for your device lock passcode or banking PINs online.
          </p>
        </div>
      </Reveal>
    </div>
  );
}
