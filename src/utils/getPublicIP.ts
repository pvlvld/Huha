export async function getPublicIP() {
  return fetch('https://ifconfig.me/ip').then((res) => {
    if (res.status === 200) {
      return res.text();
    } else {
      throw new Error('Can`t get an ip');
    }
  });
}
