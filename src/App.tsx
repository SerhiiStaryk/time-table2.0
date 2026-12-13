import { CssBaseline } from '@mui/material';
import { useEffect, useRef, useState } from 'react';
import { RouterProvider } from 'react-router-dom';
import { ChristmasSnowflakes } from './components/ChristmasSnowflakes';
import { InstallPrompt } from './components/InstallPrompt';
import { PwaUpdater } from './components/PwaUpdater';
import ChildController from './controller/ChildController';
import GroupController from './controller/GroupController';
import router from './router';
import AppTheme from './theme/AppTheme';

type AppProps = {
  disableCustomTheme?: boolean;
  enableChristmasEffects?: boolean;
};

const App = ({
  disableCustomTheme,
  enableChristmasEffects = true,
}: AppProps) => {
  const visitedRoutePaths = useRef(new Set([router.state.location.pathname]));
  const [routeVisitCount, setRouteVisitCount] = useState(1);

  useEffect(
    () =>
      router.subscribe(({ location }) => {
        if (visitedRoutePaths.current.has(location.pathname)) return;

        visitedRoutePaths.current.add(location.pathname);
        setRouteVisitCount(visitedRoutePaths.current.size);
      }),
    [],
  );

  return (
    <AppTheme disableCustomTheme={disableCustomTheme}>
      <CssBaseline enableColorScheme />
      {enableChristmasEffects && <ChristmasSnowflakes />}
      <ChildController>
        <GroupController>
          <>
            <RouterProvider router={router} />
            <PwaUpdater />
            <InstallPrompt routeVisitCount={routeVisitCount} />
          </>
        </GroupController>
      </ChildController>
    </AppTheme>
  );
};

export default App;
