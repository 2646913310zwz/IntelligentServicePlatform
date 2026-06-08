async function testRegister() {
  const response = await fetch('http://localhost:3000/api/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      username: 'testuser',
      email: 'test@example.com',
      password: 'Test123456!',
      display_name: '测试用户',
      organization_name: '测试组织',
    }),
  });

  const data: unknown = await response.json();
  console.log('状态码:', response.status);
  console.log('响应数据:', JSON.stringify(data, null, 2));
}

testRegister().catch(console.error);
