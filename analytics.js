// Vercel Web Analytics initialization
// This script will automatically track page views when deployed to Vercel

(function() {
  // Initialize analytics queue
  window.va = window.va || function () { 
    (window.vaq = window.vaq || []).push(arguments); 
  };
  
  // Load the Vercel Analytics script
  var script = document.createElement('script');
  script.defer = true;
  
  // Detect environment and use appropriate script source
  if (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') {
    // Development mode - use debug script
    script.src = 'https://va.vercel-scripts.com/v1/script.debug.js';
    console.log('[Vercel Analytics] Running in development mode');
  } else {
    // Production mode - use Vercel's optimized script path
    script.src = '/_vercel/insights/script.js';
  }
  
  // Handle script load errors gracefully
  script.onerror = function() {
    console.warn('[Vercel Analytics] Failed to load analytics script. This is expected in local development without Vercel deployment.');
  };
  
  document.head.appendChild(script);
})();
