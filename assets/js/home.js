document.getElementById("year").textContent = new Date().getFullYear();

  const canvas = document.getElementById("dynamic-bg");
  const ctx = canvas.getContext("2d");
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  let width;
  let height;
  let particles = [];

  const maxDistance = 150;

  function resizeCanvas() {
    width = canvas.width = window.innerWidth;
    height = canvas.height = window.innerHeight;
  }

  function createParticles() {
    const particleCount = window.innerWidth < 700 ? 34 : 72;
    particles = [];

    for (let i = 0; i < particleCount; i++) {
      particles.push({
        x: Math.random() * width,
        y: Math.random() * height,
        vx: (Math.random() - 0.5) * 0.35,
        vy: (Math.random() - 0.5) * 0.35,
        radius: Math.random() * 1.8 + 0.8
      });
    }
  }

  function drawBackgroundGlow() {
    const gradientOne = ctx.createRadialGradient(
      width * 0.18,
      height * 0.18,
      0,
      width * 0.18,
      height * 0.18,
      width * 0.55
    );

    gradientOne.addColorStop(0, "rgba(82, 242, 194, 0.18)");
    gradientOne.addColorStop(1, "rgba(82, 242, 194, 0)");

    const gradientTwo = ctx.createRadialGradient(
      width * 0.82,
      height * 0.12,
      0,
      width * 0.82,
      height * 0.12,
      width * 0.5
    );

    gradientTwo.addColorStop(0, "rgba(124, 92, 255, 0.22)");
    gradientTwo.addColorStop(1, "rgba(124, 92, 255, 0)");

    ctx.fillStyle = "#071018";
    ctx.fillRect(0, 0, width, height);

    ctx.fillStyle = gradientOne;
    ctx.fillRect(0, 0, width, height);

    ctx.fillStyle = gradientTwo;
    ctx.fillRect(0, 0, width, height);
  }

  function drawParticles() {
    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];

      if (!reduceMotion) {
        p.x += p.vx;
        p.y += p.vy;
      }

      if (p.x < 0 || p.x > width) p.vx *= -1;
      if (p.y < 0 || p.y > height) p.vy *= -1;

      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(248, 250, 252, 0.55)";
      ctx.fill();
    }
  }

  function drawConnections() {
    for (let i = 0; i < particles.length; i++) {
      for (let j = i + 1; j < particles.length; j++) {
        const dx = particles[i].x - particles[j].x;
        const dy = particles[i].y - particles[j].y;
        const distance = Math.sqrt(dx * dx + dy * dy);

        if (distance < maxDistance) {
          const opacity = 1 - distance / maxDistance;

          ctx.beginPath();
          ctx.moveTo(particles[i].x, particles[i].y);
          ctx.lineTo(particles[j].x, particles[j].y);
          ctx.strokeStyle = `rgba(82, 242, 194, ${opacity * 0.14})`;
          ctx.lineWidth = 1;
          ctx.stroke();
        }
      }
    }
  }

  function animate() {
    drawBackgroundGlow();
    drawConnections();
    drawParticles();

    if (!reduceMotion) {
      requestAnimationFrame(animate);
    }
  }

  window.addEventListener("resize", () => {
    resizeCanvas();
    createParticles();
    drawBackgroundGlow();
  });

  resizeCanvas();
  createParticles();
  animate();
