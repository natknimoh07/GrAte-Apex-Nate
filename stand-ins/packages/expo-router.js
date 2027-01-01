// The one thing GrAte Apex's pieces ask its router for. In Nate a page that is drawn is the page that is open.
import { useEffect } from 'react';

export const useFocusEffect = (work) => useEffect(work, [work]);
