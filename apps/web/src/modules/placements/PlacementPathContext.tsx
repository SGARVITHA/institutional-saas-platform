import { createContext, useContext } from 'react';
import { useAuth } from '../auth/AuthProvider';
import type { UserRole } from '../../shared/types';

interface PlacementContextValue {
  basePath: string;
  roleOverride: UserRole | null;
}

const PlacementContext = createContext<PlacementContextValue>({
  basePath: '/placements',
  roleOverride: null,
});

export function PlacementContextProvider({
  basePath,
  roleOverride = null,
  children,
}: {
  basePath: string;
  roleOverride?: UserRole | null;
  children: React.ReactNode;
}) {
  return (
    <PlacementContext.Provider value={{ basePath, roleOverride }}>
      {children}
    </PlacementContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function usePlacementBasePath(): string {
  return useContext(PlacementContext).basePath;
}

// eslint-disable-next-line react-refresh/only-export-components
export function usePlacementRole(): UserRole | null {
  const override = useContext(PlacementContext).roleOverride;
  const { role } = useAuth();
  return override ?? role;
}
