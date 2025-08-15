import { useEffect, useRef } from "react";

const LogoCarousel = () => {
  const carouselRef = useRef<HTMLDivElement>(null);

  const companies = [
    {
      name: "Bloomberg",
      logo: "bb-logo.png",
    },
    {
      name: "TikTok",
      logo: "tiktok-logo.png",
    },
    {
      name: "Google",
      logo: "google-logo.png",
    },
    {
      name: "Oracle",
      logo: "oracle-logo.png",
    },
    {
      name: "Meta",
      logo: "meta-logo.png",
    },
    {
      name: "Applovin",
      logo: "applovin-logo.png",
    },
    {
      name: "Samsung",
      logo: "samsung-logo.png",
    },
    {
      name: "Jefferies",
      logo: "jefferies-logo.png",
    },
  ];

  const extendedCompanies = [...companies, ...companies];

  useEffect(() => {
    const carousel = carouselRef.current;
    const scrollWidth = carousel?.scrollWidth || 0;

    let scrollPos = 0;
    let animationId: number | null = null;
    let isHovering = false;

    // Animation function for continuous scrolling
    const animate = () => {
      if (!isHovering) {
        scrollPos += 0.5;

        if (scrollPos >= scrollWidth / 2) {
          scrollPos = 0;
        }

        if (carousel) {
          carousel.scrollLeft = scrollPos;
        }
      }

      animationId = requestAnimationFrame(animate);
    };

    // Start the animation
    animationId = requestAnimationFrame(animate);

    // Event handlers for pausing on hover
    const handleMouseEnter = () => {
      isHovering = true;
    };

    const handleMouseLeave = () => {
      isHovering = false;
    };

    if (carousel) {
      carousel.addEventListener("mouseenter", handleMouseEnter);
      carousel.addEventListener("mouseleave", handleMouseLeave);
    }

    // Cleanup
    return () => {
      if (animationId !== null) {
        cancelAnimationFrame(animationId);
      }
      if (carousel) {
        carousel.removeEventListener("mouseenter", handleMouseEnter);
        carousel.removeEventListener("mouseleave", handleMouseLeave);
      }
    };
  }, []);

  return (
    <div className="w-full py-10 overflow-hidden bg-gradient-to-br from-gray-400 to-white pt-30">
      <div className="mb-5 text-center text-5xl font-medium text-black">
        From students with offers at
      </div>

      <div
        ref={carouselRef}
        className="overflow-x-hidden whitespace-nowrap mx-auto max-w-6xl"
      >
        <div className="inline-flex space-x-16 px-8  w-full px-4">
          {extendedCompanies.map((company, index) => (
            <div key={index} className="inline-block text-center">
              <div className="relative w-40 h-40 transition-all duration-300 transform hover:scale-110 group">
                <div className="w-full h-full flex items-center justify-center">
                  {company.logo ? (
                    <img
                      src={company.logo}
                      alt={`${company.name} logo`}
                      className="h-40 w-auto object-contain filter transition-all duration-300"
                    />
                  ) : (
                    <span className="text-3xl font-bold text-gray-500 group-hover:text-gray-300 transition-colors duration-300">
                      {company.name.charAt(0)}
                    </span>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default LogoCarousel;
