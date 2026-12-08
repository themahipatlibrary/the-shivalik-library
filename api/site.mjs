import { handleRequest } from '../server.mjs';

export default function site(request, response) {
  return handleRequest(request, response, '/');
}
