import { useCallback } from 'react';
import { useNavigate } from 'react-router-dom';

/**
 * Custom hook for centralized navigation logic
 * Makes it easier to manage routes and future backend changes
 */
export const useAppNavigation = () => {
  const navigate = useNavigate();

  const navigateTo = useCallback((section: string) => {
    // Direct route navigation
    const routeMap: Record<string, string> = {
      'home': '/',
      'voice': '/voice-reader/mock-story',
      'emotion': '/emotion',
      'dashboard': '/dashboard',
      'book-shop': '/book-shop',
      'goods-shop': '/goods-shop',
      'my-library': '/my-library',
      'cart': '/cart',
      'login': '/login',
      'signup': '/signup',
    };

    if (routeMap[section]) {
      navigate(routeMap[section]);
      return;
    }

    // Scroll to top
    if (section === 'top') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    // Scroll to section
    const sectionMap: Record<string, string> = {
      'create': 'hero',
      'animation': 'animation-generator',
    };

    const targetId = sectionMap[section] || section;
    const element = document.getElementById(targetId);
    
    if (element) {
      element.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [navigate]);

  return { navigateTo };
};
