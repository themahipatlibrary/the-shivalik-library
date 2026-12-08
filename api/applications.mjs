import { handleRequest } from '../server.mjs';

export default function applications(request, response) {
  return handleRequest(request, response, '/api/applications');
}
