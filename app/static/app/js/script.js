document.addEventListener("DOMContentLoaded", () => {
  const htmlElement = document.documentElement;

  const themeToggleBtn = document.getElementById("theme-toggle");
  const sunIcon = document.querySelector(".sun-icon");
  const moonIcon = document.querySelector(".moon-icon");

  const mobileMenuBtn = document.getElementById("mobile-menu-btn");
  const navLinks = document.getElementById("nav-links");
  const navLinkItems = document.querySelectorAll(".nav-link");

  const form = document.getElementById("contact-form");
  const successMessage = document.getElementById("success-message");

  const typedTextSpan = document.querySelector(".typed-text");
  const revealElements = document.querySelectorAll(".reveal");
  const sections = document.querySelectorAll("section");
  const currentYear = document.getElementById("current-year");

  const menuIcon = `
    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
      <line x1="3" y1="12" x2="21" y2="12"></line>
      <line x1="3" y1="6" x2="21" y2="6"></line>
      <line x1="3" y1="18" x2="21" y2="18"></line>
    </svg>
  `;

  const closeIcon = `
    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
      <line x1="18" y1="6" x2="6" y2="18"></line>
      <line x1="6" y1="6" x2="18" y2="18"></line>
    </svg>
  `;

  const textArray = [
    "Frontend Dasturchi",
    "Web Dizayner",
    "UI/UX Mutaxassis"
  ];

  const typingDelay = 100;
  const erasingDelay = 50;
  const newTextDelay = 2000;

  let textArrayIndex = 0;
  let charIndex = 0;

  initYear();
  initTheme();
  initMobileMenu();
  initActiveNavOnScroll();
  initTypedEffect();
  initContactForm();
  initRevealAnimation();

  function initYear() {
    if (currentYear) {
      currentYear.textContent = new Date().getFullYear();
    }
  }

  function initTheme() {
    const savedTheme = localStorage.getItem("theme") || "light";
    htmlElement.setAttribute("data-theme", savedTheme);
    updateThemeIcon(savedTheme);

    themeToggleBtn.addEventListener("click", () => {
      const currentTheme = htmlElement.getAttribute("data-theme");
      const newTheme = currentTheme === "light" ? "dark" : "light";

      htmlElement.setAttribute("data-theme", newTheme);
      localStorage.setItem("theme", newTheme);
      updateThemeIcon(newTheme);
    });
  }

  function updateThemeIcon(theme) {
    if (theme === "dark") {
      moonIcon.style.display = "none";
      sunIcon.style.display = "block";
    } else {
      sunIcon.style.display = "none";
      moonIcon.style.display = "block";
    }
  }

  function initMobileMenu() {
    mobileMenuBtn.addEventListener("click", () => {
      navLinks.classList.toggle("active");
      mobileMenuBtn.innerHTML = navLinks.classList.contains("active")
        ? closeIcon
        : menuIcon;
    });

    navLinkItems.forEach((item) => {
      item.addEventListener("click", () => {
        navLinks.classList.remove("active");
        mobileMenuBtn.innerHTML = menuIcon;
      });
    });
  }

  function initActiveNavOnScroll() {
    window.addEventListener("scroll", () => {
      let currentSectionId = "";

      sections.forEach((section) => {
        const sectionTop = section.offsetTop;
        const sectionHeight = section.clientHeight;

        if (window.scrollY >= sectionTop - sectionHeight / 3 - 80) {
          currentSectionId = section.getAttribute("id");
        }
      });

      navLinkItems.forEach((link) => {
        link.classList.remove("active");

        if (link.getAttribute("href").slice(1) === currentSectionId) {
          link.classList.add("active");
        }
      });
    });
  }

  function initTypedEffect() {
    if (!typedTextSpan || !textArray.length) return;
    setTimeout(typeText, newTextDelay);
  }

  function typeText() {
    if (charIndex < textArray[textArrayIndex].length) {
      typedTextSpan.textContent += textArray[textArrayIndex].charAt(charIndex);
      charIndex++;
      setTimeout(typeText, typingDelay);
    } else {
      setTimeout(eraseText, newTextDelay);
    }
  }

  function eraseText() {
    if (charIndex > 0) {
      typedTextSpan.textContent = textArray[textArrayIndex].substring(0, charIndex - 1);
      charIndex--;
      setTimeout(eraseText, erasingDelay);
    } else {
      textArrayIndex = (textArrayIndex + 1) % textArray.length;
      setTimeout(typeText, typingDelay + 500);
    }
  }

  function initContactForm() {
    if (!form) return;

    form.addEventListener("submit", (event) => {
      event.preventDefault();

      successMessage.style.display = "block";
      form.reset();

      setTimeout(() => {
        successMessage.style.display = "none";
      }, 4000);
    });
  }

  function initRevealAnimation() {
    const revealOptions = {
      threshold: 0.12,
      rootMargin: "0px 0px -40px 0px"
    };

    const revealObserver = new IntersectionObserver((entries, observer) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;

        entry.target.classList.add("active");
        observer.unobserve(entry.target);
      });
    }, revealOptions);

    revealElements.forEach((element) => {
      revealObserver.observe(element);
    });
  }
});